## Context

Phase 2 已有本機 Express/Socket.IO server、same-origin Socket.IO endpoint、Socket.IO client identity、client hello setup snapshot、client count broadcast 與 test message exchange。Phase 1.6 的現行 gameplay contract 仍在瀏覽器本機：pre-match setup 選擇 roundsPerMap 與 starting map，GameState 使用 currentMapId、mapCycle、round、scores、mapVote，local update logic 在 round-over 後透過 same-map next round 或 map-vote 延續，且本機流程不產生 match-over。

Phase 3 的限制是要在不重做現有 game modules 的前提下，把 1v1 即時比賽權威移到 server。兩個瀏覽器客戶端要能加入同一 room、送出 PlayerInput、接收 server-controlled GameState、完成 1v1 match，並產生 Phase 4 可持久化的 match end payload。

## Goals / Non-Goals

**Goals:**

- 建立 in-memory room model，支援兩個 Socket.IO clients 加入同一 room 並取得 p1/p2 slot。
- 讓 server 持有 room GameState，使用既有 deterministic updateGameState 與 match transition helpers 驅動 authoritative game loop。
- 定義 shared realtime room events：join room、room joined、room state、player input、ready transition、map vote、match ended、room error。
- 讓 browser room client 在 realtime room mode 下只送 input 與 command，並以 server room state 渲染 Canvas/HUD。
- 在 map-cycle boundary 定義有限 match completion：若 cumulative scores 有領先者，server 結束 match；若平手，server 進入 map-vote 並開始下一個 map cycle。
- 新增自動化兩 client Socket.IO integration tests，驗證 room join、input sync、state broadcast、round/map-cycle flow、match end payload 與 disconnect cleanup。
- 更新 roadmap Phase 3 handoff，讓 Phase 4 可以依賴 match end event shape。

**Non-Goals:**

- 不加入資料庫、ORM、match record persistence、recent match reads 或資料 schema migration。
- 不加入 Zeabur deployment、跨機器 production hardening、sticky session、cluster coordination 或 persistent room storage。
- 不加入 auth、public lobby、matchmaking queue、spectators、chat、custom map editor 或超過兩名玩家的 room。
- 不移除本機單鍵盤 game mode；Vite-only 或 realtime unavailable 時仍使用現有本機流程。

## Decisions

### Keep room state on the Socket.IO server process

Room state SHALL be process-local in memory for Phase 3. Each room stores roomId, createdAt, matchStartedAt, assigned p1/p2 sockets, latest PlayerInput per player, GameState, room status, readiness flags, map votes, last broadcast sequence, and optional match end summary.

Alternative considered: store room state in a database immediately. This belongs to Phase 4 because Phase 3 needs a fast learning loop for realtime gameplay and Phase 4 specifically owns persistence.

### Reuse local GameState update contracts from a server loop

The server game loop SHALL call existing serializable game helpers instead of creating a second gameplay rules engine. Server code can import updateGameState, startConfiguredMatch, createNextRoundState, enterMapVote, submitMapVote, map catalog values, and PlayerInput/GameState types. The server loop owns timing and input sampling; the existing update function remains deterministic for equal GameState, PlayerInput, and deltaMs.

Alternative considered: run the existing React animation frame loop in each browser and reconcile states through Socket.IO. That would keep two authorities and would not satisfy the Phase 3 server-authoritative completion standard.

### Treat clients as input senders and render server snapshots

In room mode, browser clients SHALL not mutate the authoritative room GameState locally. The client samples local keyboard input for its assigned player slot, emits serialized PlayerInput with a monotonically increasing sequence, receives room state snapshots, and renders the latest server GameState. Local-only mode continues to use the current browser update loop.

Alternative considered: make both clients send complete GameState snapshots. That creates conflict resolution problems and allows clients to overwrite authoritative state.

### Preserve map-cycle gameplay and add a finite match completion trigger

Room matches SHALL keep roundsPerMap, selected starting map, same-map next round, map voting, score preservation, and MapVoteState semantics from Phase 1.6. The Phase 3 match completes only at a map-cycle boundary when cumulative scores have a leader. If scores are tied after the final configured round of a map cycle, the room enters map-vote and starts another map cycle after both assigned players vote.

Alternative considered: end after exactly roundsPerMap rounds even on a tie. That would fail the winner/loser payload requirement. Another alternative was sudden death without map voting, but that would discard the current map-cycle voting contract that Phase 3 is required to inherit.

### Emit match end payload once for Phase 4 persistence

When a room match completes, the server SHALL emit one server:match-ended payload per room match. The payload contains roomId, winnerId, loserId, winnerClientId, loserClientId, startedAt, endedAt, durationMs, finalScores, roundsPerMap, endingMapId, and mapCycle. The server does not persist the payload in Phase 3; it remains in memory only as the latest room summary and as an emitted event for Phase 4.

Alternative considered: let the frontend compute the winner from the last room state. That makes Phase 4 persistence depend on client-side reconstruction instead of a single server-owned result event.

### Test with real Socket.IO clients and deterministic loop control

Automated verification SHALL use real Socket.IO client instances against an ephemeral local server. The game loop implementation SHALL expose test controls for tick advancement or configurable tick timing so tests can deterministically drive input, projectile hits, ready transitions, map voting, and match completion without fixed sleeps.

Alternative considered: only unit-test room helpers. Helper tests are useful but insufficient because they do not prove event names, Socket.IO room membership, broadcasting, disconnect handling, or browser client contracts.

## Implementation Contract

Behavior:

- A client can emit client:join-room with roomId and setup snapshot. The server creates the room if needed, assigns the client to p1 or p2, joins the Socket.IO room, and emits server:room-joined to that client.
- A room with one assigned player stays waiting and broadcasts room state without starting gameplay simulation.
- When the second player joins, the server starts a room match from the room setup snapshot, records startedAt, sets room status to playing, and begins authoritative tick updates.
- During playing status, each assigned client emits client:player-input with roomId, input, sequence, and sentAt. The server stores the latest input for that player's slot and applies both players' latest inputs on server ticks.
- The server broadcasts server:room-state snapshots containing roomId, room status, player slots, tick sequence, serverTime, and the current GameState. Browser room mode renders this GameState and displays room/player status.
- When a projectile hit produces round-over, the server pauses simulation. For non-final rounds, both assigned players must emit client:room-ready before the server starts the next round on the same map. For final map-cycle rounds with tied scores, both assigned players must vote before the server starts the next map cycle. For final map-cycle rounds with a leader, the server ends the match.
- The server emits server:match-ended exactly once when a room match completes. The room stops accepting gameplay input after ended status.
- Disconnecting an assigned player marks the room abandoned or waiting, stops its active loop, broadcasts updated room state to remaining clients, and releases server resources when no clients remain.
- Existing Phase 2 hello, welcome, client-count, and test-message events continue to work for connection verification.
- Existing local-only browser gameplay remains usable when no realtime server is available or when the user does not join a room.

Interface / data shape:

- New shared event names: client:join-room, server:room-joined, server:room-state, client:player-input, client:room-ready, client:map-vote, server:match-ended, server:room-error.
- ClientJoinRoomPayload: roomId string, setup ClientSetupSnapshot.
- ServerRoomJoinedPayload: roomId, clientId, playerId p1 or p2, roomStatus, setup.
- ServerRoomStatePayload: roomId, roomStatus waiting or playing or round-over or map-vote or ended or abandoned, players, tick, serverTime, gameState, readyPlayerIds, optional errorMessage.
- ClientPlayerInputPayload: roomId, input PlayerInput, sequence number, sentAt string.
- ClientRoomReadyPayload: roomId.
- ClientMapVotePayload: roomId, mapId.
- ServerMatchEndedPayload: roomId, winnerId, loserId, winnerClientId, loserClientId, startedAt, endedAt, durationMs, finalScores, roundsPerMap, endingMapId, mapCycle.
- ServerRoomErrorPayload: roomId optional, code, message.

Failure modes:

- Unknown room commands SHALL produce server:room-error without crashing the server.
- A third client joining a full two-player room SHALL receive server:room-error with a room-full code and SHALL NOT replace p1 or p2.
- Inputs from unassigned clients, wrong room ids, or ended rooms SHALL be ignored or rejected with server:room-error; they SHALL NOT mutate GameState.
- Invalid setup values SHALL be normalized with the same supported rounds and local map rules used by the current setup flow.
- If one assigned player disconnects during a match, the active loop SHALL stop for that room and remaining clients SHALL see abandoned or waiting state.

Acceptance criteria:

- npm test passes with room integration tests using at least two Socket.IO client instances.
- npm run build passes and verifies shared room event types, server room modules, and browser room client modules.
- A two-tab browser smoke test against npm run serve:realtime can join the same room, show assigned p1/p2 slots, render server state, exchange input-driven movement or combat, and observe match-ended state.
- spectra analyze add-room-server-game-loop --json reports zero Critical and Warning findings, or any remaining findings are documented after the two allowed fix iterations.
- spectra validate add-room-server-game-loop passes.

Scope boundaries:

- In scope: in-memory rooms, two-player slot assignment, server-owned GameState loop, input events, ready/map-vote commands, room state broadcasts, match end event, browser room mode UI, room client tests, server integration tests, roadmap Phase 3 handoff.
- Out of scope: persistence, database schema, auth, public lobby, matchmaking, production deployment, cross-process room coordination, more than two active players, spectators, chat, remote map loading, custom map editing.

## Risks / Trade-offs

- [Risk] In-memory rooms are lost when the process restarts. Mitigation: this is acceptable for Phase 3; Phase 4 records completed matches, and Phase 5 handles deployment stability.
- [Risk] Server tick tests can become flaky if they depend on real time. Mitigation: expose deterministic tick controls or configurable loop timing for tests and avoid fixed sleeps where explicit events can be awaited.
- [Risk] Adding room mode could accidentally break local-only gameplay. Mitigation: keep local update/render path separate and verify Vite-only fallback plus existing tests.
- [Risk] Match completion at map-cycle boundary changes the endless local cycle expectation for room matches. Mitigation: keep the finite completion trigger only in room mode and document tied boundary behavior through specs and tests.
- [Risk] Shared event contracts may grow too broad. Mitigation: keep Phase 3 events limited to room/game-loop behavior and leave persistence/deployment events to later capabilities.
