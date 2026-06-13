# room-game-loop Specification

## Purpose

This spec defines the current realtime room gameplay behavior after Phase 4 completion. The implemented gameplay loop remains the completed Phase 3 two-player model: shared room event contracts, in-memory p1/p2 room membership, server-authoritative GameState updates, serialized player input, room state broadcasts, ready and map-vote transitions, 1v1 match completion events, disconnect cleanup, browser room mode, and verification for that p1/p2 path.

Phase 4 lobby and room staging are already completed in the `lobby-room-staging` spec: players can create 4/5/6-player staging rooms, join from the room list, mark ready, reach `ready-to-start`, leave, be kicked, and view server player presence. That completed staging flow is separate from this room game loop. Until Phase 5 `add-variable-player-rooms-spectators` is applied, ready-to-start 4/5/6-player staging rooms MUST NOT create 4-6 player GameState values, MUST NOT start authoritative gameplay ticks, and MUST NOT reuse the p1/p2 room loop as a multiplayer model.

## Requirements

### Requirement: Room Event Contracts

The room game loop SHALL define shared serializable TypeScript event names and payload contracts for multiplayer room membership, pending-player role assignment, spectator role assignment, room state broadcast, player input, map voting, ready transitions, New Session consensus, room errors, and ranked multiplayer match completion. Payloads MUST contain only JSON-compatible primitives, arrays, and plain objects. These events SHALL extend the Phase 2 realtime event contract without removing client:hello, server:welcome, server:client-count, client:test-message, or server:test-message.

#### Scenario: Shared room event names are defined

- **WHEN** server and browser room code reference room events
- **THEN** both sides use shared event names for client:join-room, server:room-joined, server:room-state, client:player-input, client:room-ready, client:map-vote, client:new-session-request, client:new-session-agree, server:match-ended, and server:room-error
- **THEN** neither side duplicates hard-coded room event strings outside the shared contract module

#### Scenario: Room payloads are serializable

- **WHEN** a room payload is copied or serialized
- **THEN** the payload contains only JSON-compatible primitives, arrays, and plain objects
- **THEN** the payload contains no DOM, Canvas, React, Socket.IO socket instance, timer handle, function, class instance, Map object, or Set object

#### Scenario: Room joined payload identifies player authority

- **WHEN** the server emits server:room-joined
- **THEN** the payload role is player, pending-player, or spectator
- **THEN** a player role includes a non-null playerId and no reservedPlayerId
- **THEN** a pending-player role includes playerId null and a reservedPlayerId
- **THEN** a spectator role includes playerId null and no reservedPlayerId

#### Scenario: Room state payload exposes pending players separately

- **WHEN** the server emits server:room-state for a room with active players, pending players, and spectators
- **THEN** the payload includes players for active player slots
- **THEN** the payload includes pendingPlayers for next-round reservations
- **THEN** the payload includes spectators for pure spectators
- **THEN** pending players are not duplicated in players or spectators

#### Scenario: Room state payload exposes New Session consensus

- **WHEN** the server emits server:room-state for a room with no active New Session request
- **THEN** the payload includes newSessionRequest null
- **WHEN** the server emits server:room-state for a room with an active New Session request
- **THEN** the payload includes newSessionRequest with requester identity, required active player ids, agreed active player ids, and request time

##### Example: core room payload fields

| Payload | Required fields |
| ------- | --------------- |
| ClientJoinRoomPayload | roomId, setup |
| ServerRoomJoinedPayload | roomId, clientId, role, playerId, optional reservedPlayerId, roomStatus, setup |
| ServerRoomStatePayload | roomId, roomStatus, players, pendingPlayers, spectators, tick, serverTime, gameState, readyPlayerIds, newSessionRequest |
| RoomPendingPlayerSnapshot | clientId, displayName, connected, reservedPlayerId, joinedAt |
| RoomNewSessionRequestSnapshot | requestedByPlayerId, requestedByClientId, requestedAt, requiredPlayerIds, agreedPlayerIds |
| ClientPlayerInputPayload | roomId, input, sequence, sentAt |
| ClientRoomReadyPayload | roomId |
| ClientMapVotePayload | roomId, mapId |
| ClientNewSessionRequestPayload | roomId |
| ClientNewSessionAgreePayload | roomId |
| ServerMatchEndedPayload | roomId, winnerPlayerId, winnerClientId, participants, finalScores, startedAt, endedAt, durationMs, roundsPerMap, endingMapId, mapCycle |
| ServerRoomErrorPayload | code, message, optional roomId |

---
### Requirement: Room Membership And Setup

The server SHALL support in-memory multiplayer rooms created from Phase 4 staging rooms with capacity 4, 5, or 6. A gameplay room MUST start with the ready current staging participants when at least two participants are present and every current participant is ready. Initial active player slots MUST be assigned from those participants in join order. After gameplay starts, additional joins MUST enter pending-player state while active plus pending occupancy is below capacity; additional joins MUST enter spectator state after active plus pending occupancy reaches capacity. Gameplay start MUST use the accepted setup snapshot fields: roundsPerMap, selected starting map id, and available map ids.

#### Scenario: Two-player ready staging starts capacity four gameplay

- **WHEN** lobby room Alpha has capacity 4 and participants Alice and Bob in join order
- **WHEN** Alice and Bob are both ready
- **THEN** the room game loop creates gameplay room Alpha
- **THEN** Alice is assigned p1 and Bob is assigned p2
- **THEN** no p3 or p4 tank, score, input, ready voter, or map voter exists before a later promotion
- **THEN** the initial room GameState has status playing, round 1, mapCycle 1, and currentMapId equal to the selected starting map id
- **THEN** Alice and Bob receive server:room-state for the same room and same server-controlled GameState

#### Scenario: Three-player ready staging starts capacity five gameplay

- **WHEN** lobby room Alpha has capacity 5 and participants Alice, Bob, and Carol in join order
- **WHEN** Alice, Bob, and Carol are all ready
- **THEN** the room game loop creates gameplay room Alpha
- **THEN** Alice is assigned p1, Bob is assigned p2, and Carol is assigned p3
- **THEN** p4 and p5 remain available for later pending-player reservations

#### Scenario: Late join becomes pending player while capacity is open

- **WHEN** room Alpha has capacity 4 and is playing with active player ids p1 and p2
- **WHEN** Carol joins Alpha during the current round
- **THEN** Carol receives server:room-joined with role pending-player, playerId null, and reservedPlayerId p3
- **THEN** Carol receives server:room-state updates for Alpha
- **THEN** Alpha active player ids remain p1 and p2 until the next round or next map-cycle start

#### Scenario: Pending reservations preserve join order

- **WHEN** room Alpha has capacity 4 and is playing with active player ids p1 and p2
- **WHEN** Carol joins Alpha before Dana
- **THEN** Carol receives reservedPlayerId p3
- **WHEN** Dana joins Alpha after Carol and before the next transition
- **THEN** Dana receives reservedPlayerId p4
- **THEN** both reservations remain pending until the server creates the next round or next map cycle

#### Scenario: Capacity-filled late join becomes spectator

- **WHEN** room Alpha has capacity 4
- **WHEN** active player ids plus pending reserved player ids are p1, p2, p3, and p4
- **WHEN** Eve joins Alpha
- **THEN** Eve receives server:room-joined with role spectator and playerId null
- **THEN** Eve receives server:room-state updates for Alpha
- **THEN** active player slots, pending reservations, and the authoritative GameState remain unchanged by Eve's join

#### Scenario: Unsupported setup is normalized

- **WHEN** a staging room starts gameplay with unsupported roundsPerMap or an unsupported selected starting map id
- **THEN** the server normalizes setup using the current supported rounds-per-map values and local map catalog rules
- **THEN** the accepted setup snapshot in room payloads contains a supported roundsPerMap, selected starting map id, and available map ids
- **THEN** the server does not crash from the unsupported setup payload

##### Example: room setup values

| Incoming roundsPerMap | Incoming selected map | Accepted roundsPerMap | Accepted selected map |
| --------------------- | --------------------- | --------------------- | --------------------- |
| 3 | training-yard | 3 | training-yard |
| 7 | crossfire | 7 | crossfire |
| 4 | unknown-map | default supported value | training-yard |

---
### Requirement: Server-Authoritative Game Loop

The room server SHALL own the authoritative GameState for active multiplayer rooms. Active player clients SHALL send serialized PlayerInput values, and the server SHALL apply the latest input for each active, non-eliminated player on authoritative ticks. Pending-player clients and spectator clients MUST NOT mutate the authoritative GameState, ready state, map votes, scores, or match result. Browser clients in room mode MUST render server room state snapshots and MUST NOT advance the authoritative room GameState locally.

#### Scenario: Player input drives server state for every active slot

- **WHEN** a room is playing with active player ids p1, p2, and p3
- **WHEN** p1, p2, and p3 each have a latest PlayerInput value with positive sequence numbers
- **THEN** the server stores each input by player id
- **THEN** the next authoritative tick applies the latest input for p1, p2, and p3
- **THEN** the server broadcasts server:room-state with an increased tick value and the updated GameState

#### Scenario: Pending player input does not mutate room state

- **WHEN** Carol has role pending-player in room Alpha with reservedPlayerId p3
- **WHEN** Carol emits client:player-input for room Alpha
- **THEN** the server rejects or ignores that input with no GameState mutation
- **THEN** no p3 tank movement or projectile is created before Carol is promoted

#### Scenario: Spectator input does not mutate room state

- **WHEN** Eve has role spectator in room Alpha
- **WHEN** Eve emits client:player-input for room Alpha
- **THEN** the server rejects or ignores that input with no GameState mutation
- **THEN** the authoritative GameState for room Alpha remains unchanged by Eve's payload

#### Scenario: Eliminated player input does not affect current round

- **WHEN** p2 has roundStatus spectating after being hit in the current round
- **WHEN** p2 emits client:player-input before the round ends
- **THEN** the server does not move p2 tank or create p2 projectiles
- **THEN** the authoritative tick continues for remaining active tanks

#### Scenario: Ended room ignores gameplay input

- **WHEN** room Alpha has room status ended
- **WHEN** an active player, pending player, or spectator emits client:player-input for room Alpha
- **THEN** the server does not apply that input to the room GameState
- **THEN** no additional gameplay tick resumes for that room

#### Scenario: Server loop uses deterministic game helpers

- **WHEN** a room tick applies the same previous GameState, same latest player inputs, same active player set, and same elapsed milliseconds twice in a test-controlled loop
- **THEN** both resulting GameState values are equivalent
- **THEN** the server tick does not depend on React component state, DOM keyboard events, Canvas drawing state, browser animation frames, or client wall-clock authority

---
### Requirement: Room Round And Map-Cycle Flow

The room game loop SHALL preserve map-cycle gameplay contracts while controlling transitions on the server for the current active player slots. A hit SHALL eliminate only the target player from the current round and award one point to the shooter. A non-final round requires every current active player slot to be ready before the next same-map round starts. A tied final round within a map cycle requires every current active player slot to vote before the next map cycle starts. Scores SHALL be cumulative across map cycles until match completion. Pending players present before the server creates the next same-map round or next map cycle MUST be promoted into that new active roster without sending ready or map-vote commands.

#### Scenario: Hit eliminates target and continues round

- **WHEN** p1 projectile hits p2 during a room playing round with active player ids p1, p2, and p3
- **THEN** p1 score increases by one
- **THEN** p2 roundStatus becomes spectating for the current round
- **THEN** p1 and p3 remain active if their tanks were alive before the hit
- **THEN** the room remains playing while at least two active tanks remain

#### Scenario: Non-final round waits for current active players ready

- **WHEN** room Alpha is round-over after round 1 of 3 with active player ids p1 and p2
- **WHEN** Carol is pending-player with reservedPlayerId p3
- **WHEN** only p1 emits client:room-ready
- **THEN** the server keeps the room in round-over
- **WHEN** p2 emits client:room-ready
- **THEN** the server promotes Carol to p3
- **THEN** the server starts round 2 on the same current map with active player ids p1, p2, and p3
- **THEN** cumulative scores are preserved, p3 starts with score 0, all active tanks are alive, and active projectiles are removed

#### Scenario: Multiple pending players join the next round together

- **WHEN** room Alpha has capacity 4 and is round-over with active player ids p1 and p2
- **WHEN** Carol is pending-player with reservedPlayerId p3
- **WHEN** Dana is pending-player with reservedPlayerId p4
- **WHEN** p1 and p2 have both emitted client:room-ready
- **THEN** the server starts the next same-map round with active player ids p1, p2, p3, and p4
- **THEN** Carol controls p3 and Dana controls p4 in that new round

#### Scenario: Tied completed map cycle waits for current active player votes

- **WHEN** room Alpha completes the final configured round of a map cycle with active player ids p1 and p2
- **WHEN** cumulative top scores are tied after the hit
- **WHEN** Carol is pending-player with reservedPlayerId p3
- **THEN** the room does not emit server:match-ended
- **THEN** the authoritative GameState status becomes map-vote
- **THEN** required map voters are p1 and p2 until the next map cycle is created

#### Scenario: Map vote promotes pending players into next map cycle

- **WHEN** room Alpha is in map-vote status after a tied completed map cycle
- **WHEN** Carol is pending-player with reservedPlayerId p3
- **WHEN** every current active player emits a valid client:map-vote payload
- **THEN** the server resolves the map vote using the existing unique-winner and injected tie-breaker semantics
- **THEN** the server promotes Carol to p3
- **THEN** the selected map becomes currentMapId
- **THEN** round resets to 1, mapCycle increments by 1, scores are preserved, p3 starts with score 0, all active tanks spawn from the selected map, and projectiles are removed

#### Scenario: Pending player command is not required before promotion

- **WHEN** Carol has role pending-player in room Alpha
- **WHEN** Alpha is round-over or map-vote
- **THEN** Carol is not included in readyPlayerIds requirements or map vote requirements before promotion
- **THEN** Carol is promoted when the active player transition requirements are satisfied

#### Scenario: Invalid room transition command is rejected

- **WHEN** a pending player, spectator, or active player emits client:room-ready or client:map-vote for a room state where that command is not valid for that role
- **THEN** the server ignores or rejects the command with server:room-error
- **THEN** the room does not skip required ready or voting conditions
- **THEN** authoritative GameState, readyPlayerIds, map votes, and finalScores remain unchanged by that invalid command

---
### Requirement: Match Completion Event

The room game loop SHALL complete a multiplayer match at a map-cycle boundary when cumulative scores have a unique leader among current active player slots. The server MUST emit exactly one server:match-ended payload per completed room match. The payload SHALL contain room, timing, final score, ranked participant, winner, rounds-per-map, ending map, and map-cycle information required by the Phase 6 match-records handoff. Pending players that are not promoted before match completion MUST NOT appear in participants or finalScores. Phase 5 SHALL NOT persist the match result.

#### Scenario: Unique leader at map-cycle boundary ends match

- **WHEN** a projectile hit completes the final configured round of a room map cycle
- **WHEN** p2 has the unique highest cumulative score after the hit
- **THEN** the server sets room status to ended
- **THEN** the server emits server:match-ended exactly once to active players, pending players, and spectators in that room
- **THEN** the payload identifies winnerPlayerId, winnerClientId, roomId, startedAt, endedAt, durationMs, finalScores, participants, roundsPerMap, endingMapId, and mapCycle
- **THEN** the room stops accepting gameplay input

#### Scenario: Ranked participants include promoted active player slots only

- **WHEN** a capacity 4 match ends with promoted active player ids p1, p2, and p3
- **WHEN** Dana is still pending-player with reservedPlayerId p4 and has not reached an active round
- **THEN** participants contains p1, p2, and p3
- **THEN** participants does not contain p4
- **THEN** finalScores contains exactly p1, p2, and p3

#### Scenario: Match end payload duration is derived from server timestamps

- **WHEN** a room match starts at 2026-06-08T10:00:00.000Z
- **WHEN** the same room match ends at 2026-06-08T10:02:15.250Z
- **THEN** the server:match-ended payload contains startedAt equal to 2026-06-08T10:00:00.000Z
- **THEN** the payload contains endedAt equal to 2026-06-08T10:02:15.250Z
- **THEN** the payload contains durationMs equal to 135250

#### Scenario: Completed match is not persisted in Phase 5

- **WHEN** a room match emits server:match-ended
- **THEN** the server does not write the match result to a database, file, or external service
- **THEN** persistence remains the responsibility of the later match-records capability

---
### Requirement: Disconnect And Room Cleanup

The room server SHALL handle room socket disconnects without leaving player slots, pending reservations, spectator records, active gameplay loops, or room state broadcasts running for rooms that cannot continue. Disconnect handling MUST preserve server stability, MUST release any player slot, pending reservation, or spectator record owned by the disconnected socket, and MUST broadcast the resulting room status to remaining connected clients when any remain connected. An active player disconnect MUST keep the room playable when at least two active players remain after cleanup. Abrupt browser exits that do not deliver a client-side lifecycle disconnect SHALL still be cleaned through Socket.IO disconnect or heartbeat timeout processing.

#### Scenario: Active player disconnect continues playable multiplayer match

- **WHEN** room Alpha has status playing with active player slots p1, p2, and p3
- **WHEN** the socket assigned to p2 disconnects
- **THEN** the server releases p2 from Alpha's active roster
- **THEN** Alpha's authoritative GameState excludes p2 from active tanks and future required player actions
- **THEN** Alpha keeps status playing
- **THEN** authoritative tick advancement continues for p1 and p3
- **THEN** p1 and p3 receive server:room-state reflecting the current active roster

#### Scenario: Active player disconnect makes two-player match non-playable

- **WHEN** room Alpha has status playing with active player slots p1 and p2
- **WHEN** the socket assigned to p1 disconnects
- **THEN** the server releases p1 from Alpha's active roster
- **THEN** the server stops authoritative tick advancement for Alpha
- **THEN** Alpha room status becomes abandoned when p2 remains connected
- **THEN** p2 receives server:room-state reflecting the abandoned room state and current membership

#### Scenario: Pending player disconnect removes reservation

- **WHEN** room Alpha has status playing and Carol is pending-player with reservedPlayerId p3
- **WHEN** Carol disconnects
- **THEN** the server removes Carol from pendingPlayers
- **THEN** reservedPlayerId p3 becomes available for a later pending joiner when capacity remains open
- **THEN** active player slots and the authoritative GameState remain unchanged
- **THEN** gameplay timers continue when the room is otherwise playable

#### Scenario: Spectator disconnect leaves gameplay unchanged

- **WHEN** room Alpha has status playing and spectator Eve is connected
- **WHEN** Eve disconnects
- **THEN** the server removes Eve from Alpha spectator records
- **THEN** active player slots and pending reservations remain unchanged
- **THEN** the authoritative GameState for Alpha remains unchanged
- **THEN** gameplay timers continue when the room is otherwise playable

#### Scenario: Browser page exit reaches room disconnect cleanup

- **WHEN** a browser has joined room Alpha as active player, pending player, or spectator
- **WHEN** the browser dispatches pagehide or beforeunload and the room connection disconnects
- **THEN** the server processes that socket through the normal disconnect cleanup path
- **THEN** player slot, pending reservation, or spectator membership owned by that socket is released
- **THEN** repeated lifecycle events do not leave duplicate room records

#### Scenario: Empty room releases resources

- **WHEN** every active player, pending player, and spectator in room Alpha has disconnected or timed out
- **THEN** the server stops any active loop for room Alpha
- **THEN** the server removes room Alpha from the active room registry or marks it eligible for immediate cleanup
- **THEN** later room ticks do not broadcast state for room Alpha
- **THEN** a later join for room Alpha starts from fresh room state rather than inheriting disconnected player, pending player, or spectator data


<!-- @trace
source: fix-multiplayer-disconnect-continue-room-cleanup
updated: 2026-06-12
code:
  - server/lobby.ts
  - src/App.tsx
  - server/rooms.ts
  - src/realtime/roomClient.ts
  - server/gameLoop.ts
  - src/realtime/lobbyClient.ts
tests:
  - src/realtime/__tests__/lobbyClient.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - server/__tests__/lobbyStaging.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - server/__tests__/roomGameLoop.test.ts
-->

---
### Requirement: Browser Room Client Mode

The browser frontend SHALL expose a room mode for lobby-started multiplayer play while preserving the existing local-only game. In room mode, the browser SHALL track whether it is an active player, pending player, or spectator; display room id and role; send keyboard input only for an assigned active player slot; render the latest server room GameState; and display match ended state from the server. Lobby-started gameplay MUST deliver server room events to the same frontend state that renders room mode, even when the implementation keeps a separate direct-debug room client path.

#### Scenario: Browser joins gameplay as active player from staging

- **WHEN** a player reaches gameplay through a ready-to-start staging room
- **THEN** after server:room-joined, the UI shows room id Alpha, role player, and the assigned player slot p1 through p6
- **THEN** the browser sends PlayerInput only for its assigned player slot

#### Scenario: Lobby-started gameplay reaches visible room UI

- **WHEN** Alice and Bob start a capacity 4 room from the lobby staging flow
- **THEN** server:room-joined and server:room-state from that lobby-started room update the frontend room state used by the visible gameplay screen
- **THEN** Alice and Bob leave the staging screen for the multiplayer gameplay view
- **THEN** the transition does not depend on a separate unjoined room socket receiving those events

#### Scenario: Room client controls are slot-independent

- **WHEN** the browser is in room mode for room Alpha
- **WHEN** the server has assigned that browser to player slot p5
- **WHEN** the local user presses W, A, S, D, or Space
- **THEN** the browser sends a client:player-input payload containing the matching PlayerInput intent for p5
- **THEN** the local user controls the assigned room tank without pressing Arrow keys or Enter

##### Example: room client input profile

| Local key | PlayerInput field |
| --------- | ----------------- |
| W | moveForward |
| S | moveBackward |
| A | turnLeft |
| D | turnRight |
| Space | fire |

#### Scenario: Browser joins gameplay as pending player

- **WHEN** Carol joins room Alpha after gameplay has started and capacity remains open
- **THEN** after server:room-joined, the UI shows room id Alpha, role pending-player, and the reserved player slot
- **THEN** the browser renders server room state snapshots
- **THEN** the browser does not send gameplay input, ready, or map-vote commands before promotion
- **THEN** when the server promotes Carol, the UI updates to role player with the assigned player slot

#### Scenario: Browser joins gameplay as spectator

- **WHEN** Eve joins room Alpha after active plus pending occupancy reaches capacity
- **THEN** after server:room-joined, the UI shows room id Alpha and role spectator
- **THEN** the browser renders server room state snapshots
- **THEN** the browser does not send gameplay input, ready, or map-vote commands for that spectator connection

#### Scenario: Browser renders server-controlled game state

- **WHEN** the browser is in room mode and receives server:room-state
- **THEN** the Canvas renders the GameState from that payload
- **THEN** the browser room mode does not call the local animation-frame update loop to mutate the authoritative room GameState

#### Scenario: Local-only game remains usable without realtime room

- **WHEN** the app is served from a frontend-only development server or no room has been joined
- **THEN** the existing pre-match setup and local keyboard gameplay remain usable
- **THEN** the absence of room events does not throw an uncaught React runtime error
- **THEN** same-window local-only gameplay still maps player two controls to ArrowUp, ArrowDown, ArrowLeft, ArrowRight, and Enter

#### Scenario: Match ended state is visible in the browser

- **WHEN** the browser receives server:match-ended for its current room
- **THEN** the UI shows the winner, ranked participant results, final scores, room id, and duration from the payload
- **THEN** room input controls no longer send gameplay input for that ended room

---
### Requirement: Room Game Loop Verification

The project SHALL include automated and manual verification for partial-start multiplayer rooms, pending-player promotion, spectator behavior, browser handoff, and existing Phase 5 multiplayer behavior. Automated tests MUST cover real Socket.IO room membership with partial capacity starts, player slot assignment, pending reservations, server-authoritative input application, room state broadcast, ready transitions, hit-player spectating, tied map-cycle voting, ranked match end payload, active player disconnect cleanup, pending player disconnect cleanup, spectator disconnect cleanup, and empty room resource cleanup.

#### Scenario: Automated room tests use partial capacity starts

- **WHEN** the test command runs
- **THEN** tests start the realtime server on an ephemeral local port
- **THEN** two Socket.IO clients can start gameplay from a capacity 4 ready staging room
- **THEN** three Socket.IO clients can start gameplay from a capacity 5 ready staging room
- **THEN** one ready Socket.IO client cannot start gameplay alone
- **THEN** tests verify assigned player slots, room state broadcasts, input-driven authoritative state changes, active socket disconnect cleanup, slot release, and empty room cleanup

#### Scenario: Automated tests verify pending player flow

- **WHEN** the test command runs
- **THEN** tests join a third client after a capacity 4 room starts with p1 and p2
- **THEN** tests verify that client receives role pending-player, playerId null, and reservedPlayerId p3
- **THEN** tests verify pending input, ready, and map-vote commands do not mutate room gameplay
- **THEN** tests verify pending promotion at the next same-map round start
- **THEN** tests verify two pending players are promoted in join order as p3 and p4
- **THEN** tests verify pending disconnect leaves active gameplay state unchanged

#### Scenario: Automated tests verify spectator flow after capacity is filled

- **WHEN** the test command runs
- **THEN** tests fill a capacity 4 room through active players plus pending reservations
- **THEN** tests join an additional client after capacity occupancy reaches 4
- **THEN** tests verify that client receives role spectator and playerId null
- **THEN** tests verify spectator input, ready, and map-vote commands do not mutate room gameplay
- **THEN** tests verify spectator disconnect leaves active and pending gameplay state unchanged

#### Scenario: Automated tests verify match completion payload

- **WHEN** the test command runs
- **THEN** tests drive or construct a room state that completes a map cycle with a unique score leader
- **THEN** tests verify server:match-ended is emitted exactly once
- **THEN** tests verify the payload contains winnerPlayerId, winnerClientId, participants, finalScores, startedAt, endedAt, durationMs, roundsPerMap, endingMapId, and mapCycle
- **THEN** tests verify unpromoted pending players are excluded from participants and finalScores

#### Scenario: Frontend tests verify browser handoff and stale staging cleanup

- **WHEN** the frontend realtime tests run
- **THEN** tests verify lobby-started server:room-joined and server:room-state events update the visible room state
- **THEN** tests verify a non-hoster Exit Room clears stagingState and returns that client to lobby state
- **THEN** tests verify pending-player and spectator clients do not send gameplay input, ready, or map-vote commands

#### Scenario: Build verifies shared room contracts

- **WHEN** the build command runs
- **THEN** TypeScript validates shared room event types, server room modules, browser room client modules, lobby client modules, and imports from the existing game modules
- **THEN** Vite builds the React frontend successfully

#### Scenario: Served browser verifies partial start and pending join

- **WHEN** the built app is served through the realtime server
- **WHEN** two browser tabs create a capacity 4 room through the lobby flow and mark ready
- **THEN** both tabs show connected realtime status, the same room id, distinct assigned player slots, and server-controlled gameplay state
- **WHEN** a third browser joins the same room during the current round
- **THEN** the third browser shows pending-player mode
- **WHEN** the next round starts
- **THEN** the third browser becomes an active player without pressing Ready
- **THEN** the canvas, scoreboard, room controls, pending information, and spectator information do not overlap on desktop or narrow viewports

---
### Requirement: Room Game Loop Staging Boundary

The room game loop SHALL consume lobby room staging after at least two current participants are present and every current participant is ready. Staging rooms with fewer than two participants MUST NOT create multiplayer GameState values, MUST NOT start authoritative gameplay ticks, and MUST NOT assign player slots before the ready-to-start condition is met. Once ready-to-start is reached, the room game loop SHALL convert the current staging participants into active multiplayer players and keep unused capacity available for pending-player joins during gameplay.

#### Scenario: Single participant staging does not start gameplay

- **WHEN** a staging room with capacity 4 has one participant and that participant is ready
- **THEN** the staging room status remains waiting
- **THEN** the room game loop does not create a GameState for that room
- **THEN** the room game loop does not start authoritative ticks for that room

#### Scenario: Not-all-ready staging does not start gameplay

- **WHEN** a staging room with capacity 4 has three participants
- **WHEN** only two participants are ready
- **THEN** the staging room status remains waiting
- **THEN** the room game loop does not create a GameState for that room
- **THEN** the room game loop does not start authoritative ticks for that room

#### Scenario: Partial ready-to-start staging starts Phase 5 gameplay

- **WHEN** a staging room with capacity 4 has two participants
- **WHEN** both participants are ready
- **THEN** the staging room status becomes ready-to-start
- **THEN** the room game loop creates a multiplayer GameState for p1 and p2
- **THEN** the room game loop starts authoritative ticks for that room
- **THEN** p3 and p4 remain available for pending-player joins during gameplay

#### Scenario: Phase 5 keeps Local Practice separate

- **WHEN** lobby-started room gameplay begins in Phase 5
- **THEN** it uses the active and pending player ids for that room capacity
- **THEN** Local Practice remains the separate p1 and p2-only browser-local flow

---
### Requirement: Room Game Loop Handoff Verification

The project SHALL verify that Phase 5 starts gameplay only from completed staging handoff and that the completed multiplayer result shape is available for Phase 6 match-records work.

#### Scenario: Tests reject accidental partial game loop start

- **WHEN** automated tests drive a four-player staging room with only three ready participants
- **THEN** no server:room-state gameplay payload with a GameState is emitted for that staging room
- **THEN** no authoritative tick timer is started for that staging room

#### Scenario: Tests verify completed staging starts gameplay

- **WHEN** automated tests drive a four-player staging room to full ready-to-start state
- **THEN** server:room-state gameplay payloads are emitted for that room
- **THEN** authoritative ticks can advance the room GameState
- **THEN** active player slots are p1, p2, p3, and p4

#### Scenario: Match-records handoff uses multiplayer result

- **WHEN** a Phase 5 room match emits server:match-ended
- **THEN** the payload contains participant results for every assigned player slot
- **THEN** the payload contains enough room, timing, score, winner, rounds-per-map, ending-map, and map-cycle data for the later match-records capability
- **THEN** later match-records work does not need the old 1v1-only loser field to persist multiplayer results

---
### Requirement: Room New Session Active-Player Consensus

The room game loop SHALL keep multiplayer New Session changes under server authority. In room mode, an active player requesting New Session MUST create a room-level consensus request instead of leaving the room, disconnecting the room socket, switching to local-only play, or locally resetting GameState. The requester MUST count as agreed. The required agreement set MUST be the active player ids in the room at request time. The server MUST restart the same room session only after every required active player has agreed. Pending players and spectators MUST NOT count toward the agreement set and MUST NOT mutate New Session consensus, authoritative GameState, ready state, map votes, scores, or match result.

#### Scenario: Single active player request does not restart the room

- **WHEN** room Alpha is playing with active player ids p1 and p2
- **WHEN** p1 emits client:new-session-request for Alpha
- **THEN** Alpha remains the same room
- **THEN** p1 remains connected as active player p1
- **THEN** p2 remains connected as active player p2
- **THEN** Alpha authoritative GameState, scores, ready state, map votes, and match result remain unchanged
- **THEN** Alpha server:room-state includes a newSessionRequest with requiredPlayerIds p1 and p2
- **THEN** newSessionRequest agreedPlayerIds contains p1 and does not contain p2

#### Scenario: All required active players restart the same room

- **WHEN** room Alpha has an active New Session request with requiredPlayerIds p1 and p2
- **WHEN** p2 emits client:new-session-agree for Alpha
- **THEN** the server restarts Alpha with a new authoritative GameState using Alpha's accepted setup snapshot
- **THEN** Alpha keeps the same room id, capacity, active player clients, spectators, and setup snapshot
- **THEN** Alpha scores reset for the restarted session
- **THEN** Alpha readyPlayerIds, map votes, latest inputs, match-ended payload, and newSessionRequest are cleared
- **THEN** every connected active player, pending player, and spectator in Alpha receives the same restarted server:room-state

#### Scenario: Three active players all agree before restart

- **WHEN** room Alpha is playing with active player ids p1, p2, and p3
- **WHEN** p1 emits client:new-session-request for Alpha
- **WHEN** p2 emits client:new-session-agree for Alpha
- **THEN** Alpha does not restart yet
- **WHEN** p3 emits client:new-session-agree for Alpha
- **THEN** the server restarts Alpha with p1, p2, and p3 as active players

#### Scenario: Pending reservations promote when consensus restarts a session

- **WHEN** room Alpha is playing with active player ids p1 and p2
- **WHEN** Carol is pending-player with reservedPlayerId p3
- **WHEN** Alpha has a New Session request with requiredPlayerIds p1 and p2
- **WHEN** p1 and p2 have both agreed
- **THEN** the server restarts Alpha with active player ids p1, p2, and p3
- **THEN** Carol becomes active player p3 without sending Ready, Map Vote, New Session request, or New Session agree
- **THEN** p3 starts the restarted session with score 0

#### Scenario: Pending player and spectator cannot affect consensus

- **WHEN** room Alpha is playing with active player ids p1 and p2
- **WHEN** Carol is pending-player with reservedPlayerId p3
- **WHEN** Eve is spectator
- **WHEN** Carol or Eve emits client:new-session-request or client:new-session-agree for Alpha
- **THEN** Alpha authoritative GameState, scores, ready state, map votes, match result, and newSessionRequest remain unchanged
- **THEN** Carol remains pending-player
- **THEN** Eve remains spectator

#### Scenario: Browser room mode stays in room while consensus is pending

- **WHEN** Alice is active player p1 in room Alpha
- **WHEN** Alice clicks New Session while Alpha has no active New Session request
- **THEN** Alice's browser sends client:new-session-request
- **THEN** Alice's browser remains in room mode for Alpha
- **THEN** Alice's browser does not call local-only New Session reset
- **THEN** Alice's browser displays the pending New Session request and Alice's agreed state
- **WHEN** Bob is required active player p2 and has not agreed
- **THEN** Bob's browser displays an Agree action for the pending New Session request

#### Scenario: Local Practice New Session remains local-only

- **WHEN** the browser is in Local Practice and not joined to a room
- **WHEN** the player clicks New Session
- **THEN** the browser immediately resets the local session
- **THEN** no client:new-session-request or client:new-session-agree room event is emitted

---
### Requirement: Gameplay Room Leave Cleanup

The room game loop SHALL handle explicit leave requests from clients already joined to a playing room with the same ownership cleanup semantics as socket disconnect for the leaving role. Active player leave MUST release the assigned player slot, clear any active New Session request, remove the player from future required ready, map-vote, New Session, and match-result participation, and continue authoritative gameplay when at least two active players remain. Active player leave MUST stop authoritative tick advancement and transition the room to abandoned when fewer than two active players remain and another room client remains connected. Pending-player and spectator leave MUST remove only the leaving pending reservation or spectator record and MUST NOT mutate active player slots, GameState, scores, ready state, map votes, or match result.

#### Scenario: Active player leaves a playable multiplayer room

- **WHEN** room Alpha has status playing with active player slots p1, p2, and p3
- **WHEN** p2 explicitly leaves room Alpha through client:leave-room
- **THEN** the server releases p2 from Alpha
- **THEN** the server clears any active New Session request for Alpha
- **THEN** Alpha's authoritative GameState excludes p2 from active tanks and future required player actions
- **THEN** Alpha room status remains playing
- **THEN** authoritative tick advancement continues for p1 and p3
- **THEN** p1 and p3 receive server:room-state reflecting the current active roster

#### Scenario: Active player leaves a two-player room

- **WHEN** room Alpha has status playing with active player slots p1 and p2
- **WHEN** p1 explicitly leaves room Alpha through client:leave-room
- **THEN** the server releases p1 from Alpha
- **THEN** the server clears any active New Session request for Alpha
- **THEN** the server stops authoritative tick advancement for Alpha
- **THEN** Alpha room status becomes abandoned when p2 remains connected
- **THEN** p2 receives server:room-state reflecting abandoned status and current membership

#### Scenario: Hoster leave after gameplay start follows active player semantics

- **WHEN** room Alpha was created by Alice as hoster and has already started gameplay
- **WHEN** Alice explicitly leaves Alpha through client:leave-room or disconnects
- **THEN** the server treats Alice as the leaving active player slot owner
- **THEN** the server does not apply staging room close semantics to Alpha
- **THEN** remaining room clients receive continued playing state when at least two active players remain
- **THEN** remaining room clients receive abandoned room state only when fewer than two active players remain

#### Scenario: Pending player leaves a playing room

- **WHEN** room Alpha has status playing and Carol is pending-player with reservedPlayerId p3
- **WHEN** Carol explicitly leaves Alpha through client:leave-room
- **THEN** the server removes Carol from pendingPlayers
- **THEN** reservedPlayerId p3 becomes available for a later pending joiner while capacity remains open
- **THEN** active player slots and the authoritative GameState remain unchanged
- **THEN** gameplay timers continue when Alpha is otherwise playable

#### Scenario: Spectator leaves a playing room

- **WHEN** room Alpha has status playing and Eve is a spectator
- **WHEN** Eve explicitly leaves Alpha through client:leave-room
- **THEN** the server removes Eve from spectators
- **THEN** active player slots, pending reservations, and the authoritative GameState remain unchanged
- **THEN** gameplay timers continue when Alpha is otherwise playable

#### Scenario: Leave and disconnect produce matching cleanup outcomes

- **WHEN** a room client owns an active player slot, pending reservation, or spectator record in room Alpha
- **WHEN** that client either emits client:leave-room or reaches Socket.IO disconnect cleanup
- **THEN** the released server-owned room membership matches the client's role
- **THEN** repeated leave and disconnect processing does not leave duplicate room records

##### Example: playing room leave outcomes

| Leaving role | Remaining active players | Room status effect | Membership effect | GameState effect |
| ------------ | ------------------------ | ------------------ | ----------------- | ---------------- |
| active player | 2 or more | playing continues | assigned player slot released | departed tank removed from active roster |
| active player | fewer than 2 | abandoned when any room client remains | assigned player slot released | no further ticks |
| pending-player | unchanged active roster | unchanged when active room remains playable | pending reservation removed | unchanged |
| spectator | unchanged active roster | unchanged when active room remains playable | spectator record removed | unchanged |

<!-- @trace
source: fix-multiplayer-disconnect-continue-room-cleanup
updated: 2026-06-12
code:
  - server/lobby.ts
  - src/App.tsx
  - server/rooms.ts
  - src/realtime/roomClient.ts
  - server/gameLoop.ts
  - src/realtime/lobbyClient.ts
tests:
  - src/realtime/__tests__/lobbyClient.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - server/__tests__/lobbyStaging.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - server/__tests__/roomGameLoop.test.ts
-->

---
### Requirement: Room Map Selection Uses Expanded Catalog

The room game loop SHALL use the validated map package catalog for room setup normalization, first map-cycle startup, and post-map-cycle map voting. A room MUST start its first map cycle on the server-accepted selectedStartingMapId from setup. A room MUST enter map-vote only after the configured roundsPerMap map cycle is complete and a next map cycle is required. Map votes MUST be accepted only from current active players and MUST select from the room GameState availableMapIds. The starter map packages training-yard, crossfire, fortress-grid, and split-field MUST remain eligible, and valid additional package maps MUST be eligible when present in the server-accepted catalog.

#### Scenario: Selected starting map starts first room map cycle

- **WHEN** room Alpha starts gameplay from staging setup with selectedStartingMapId fortress-grid
- **THEN** the room game loop creates the initial GameState with currentMapId fortress-grid
- **THEN** round is 1
- **THEN** mapCycle is 1
- **THEN** availableMapIds equal the server-accepted validated map package catalog ids

#### Scenario: Additional package map starts first room map cycle

- **WHEN** the validated map package catalog includes desert-base
- **WHEN** room Alpha starts gameplay from staging setup with selectedStartingMapId desert-base
- **THEN** the room game loop creates the initial GameState with currentMapId desert-base
- **THEN** tanks spawn from the desert-base package spawn definitions
- **THEN** obstacles come from the desert-base package obstacle definitions

#### Scenario: Non-final round does not enter map selection

- **WHEN** room Alpha has roundsPerMap 3 and finishes round 1 on split-field
- **THEN** Alpha enters round-over state
- **THEN** Alpha waits for current active players to ready for round 2 on split-field
- **THEN** Alpha does not enter map-vote before the configured map cycle is complete

#### Scenario: Completed map cycle exposes package catalog vote choices

- **WHEN** room Alpha completes round 3 of 3 and requires a next map cycle
- **THEN** Alpha enters map-vote state
- **THEN** Alpha mapVote eligibleMapIds equal Alpha GameState availableMapIds
- **THEN** Alpha mapVote eligibleMapIds contain training-yard, crossfire, fortress-grid, and split-field
- **THEN** Alpha mapVote eligibleMapIds contain any additional valid package maps accepted for that room
- **THEN** required map voters are the current active player ids
- **THEN** pending players and spectators are excluded from required map voters

#### Scenario: Vote for package map starts next map cycle

- **WHEN** room Alpha is in map-vote state with active players p1, p2, and p3
- **WHEN** p1 votes desert-base, p2 votes desert-base, and p3 votes split-field
- **THEN** the server resolves desert-base as the selected map
- **THEN** Alpha starts the next map cycle with currentMapId desert-base
- **THEN** round resets to 1 and mapCycle increments by 1
- **THEN** cumulative scores remain preserved

#### Scenario: Invalid map vote does not complete voting

- **WHEN** room Alpha is in map-vote state
- **WHEN** p1 votes unknown-map
- **THEN** the server ignores or rejects the invalid vote without selecting a map
- **THEN** Alpha remains in map-vote until every current active player has a valid eligible map vote
- **THEN** GameState.currentMapId remains unchanged until a valid vote resolution starts the next map cycle

##### Example: map-vote resolution with package maps

| Required voters | Votes | Expected result |
| ---------------- | ----- | --------------- |
| p1,p2,p3 | p1=desert-base, p2=desert-base, p3=split-field | desert-base |
| p1,p2 | p1=split-field | pending |
| p1,p2 | p1=unknown-map, p2=training-yard | pending |
| p1,p2 | p1=crossfire, p2=split-field with tie-breaker split-field | split-field |


<!-- @trace
source: add-map-package-loader
updated: 2026-06-13
code:
  - src/game/types.ts
  - public/maps/catalog.json
  - server/matchRecords.ts
  - src/game/maps.ts
  - src/RecentMatchRecordsPanel.tsx
  - server/rooms.ts
  - src/App.tsx
  - public/maps/desert-base/map.json
  - src/game/mapPackageSchema.ts
  - public/maps/fortress-grid/map.json
  - public/maps/split-field/map.json
  - src/realtime/lobbyClient.ts
  - src/realtime/events.ts
  - src/realtime/roomClient.ts
  - src/game/render.ts
  - public/maps/crossfire/map.json
  - public/maps/training-yard/map.json
  - server/events.ts
  - src/styles.css
  - server/gameLoop.ts
  - server/realtime.ts
  - server/lobby.ts
tests:
  - src/game/__tests__/mapPackageSchema.test.ts
  - src/game/__tests__/mapVoting.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - src/realtime/__tests__/events.test.ts
  - server/__tests__/lobbyStaging.test.ts
  - server/__tests__/realtimeServer.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - src/realtime/__tests__/lobbyClient.test.ts
  - src/game/__tests__/render.test.ts
  - server/__tests__/roomGameLoop.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/game/__tests__/matchFlow.test.ts
-->

---
### Requirement: Room Match Completion Persists Match Record

The room game loop SHALL persist one match record when a server-authoritative multiplayer room reaches match completion and emits `server:match-ended`. Persistence MUST use the same ranked result payload as the emitted match-ended event. Persistence MUST NOT change the room status transition, the emitted match-ended payload, active-player cleanup rules, pending-player exclusion rules, spectator delivery rules, or New Session consensus behavior.

#### Scenario: Match completion saves the emitted result

- **WHEN** room Alpha completes a map cycle with a unique winner
- **THEN** the room game loop emits `server:match-ended` exactly once
- **THEN** the room game loop passes the same roomId, winnerPlayerId, winnerClientId, participants, finalScores, startedAt, endedAt, durationMs, roundsPerMap, endingMapId, and mapCycle values to the match records repository
- **THEN** the persisted record can be read through the recent match records contract

#### Scenario: Persistence failure does not block match end

- **WHEN** room Alpha reaches match completion
- **WHEN** the match records repository cannot write the record
- **THEN** Alpha still transitions to ended room status
- **THEN** Alpha still emits `server:match-ended` to active players, pending players, and spectators in that room
- **THEN** the failed write does not resume gameplay ticks or require another ready or map-vote command

#### Scenario: Duplicate completion path does not duplicate records

- **WHEN** room Alpha has already persisted a record for a completed match
- **WHEN** the room completion handling is invoked again for the same match result
- **THEN** the match records repository keeps exactly one record for that deterministic recordId
- **THEN** the room game loop does not emit a second authoritative match result for clients

#### Scenario: Local Practice remains outside room records

- **WHEN** a browser completes a Local Practice map cycle or local-only flow
- **THEN** no room game loop match record is created
- **THEN** recent multiplayer match records remain unchanged by Local Practice

##### Example: room completion record handoff

| Match-ended value | Persisted record value |
| ----------------- | ---------------------- |
| roomId alpha | roomId alpha |
| winnerPlayerId p3 | winnerPlayerId p3 |
| participants p3,p1,p2 | participants p3,p1,p2 |
| finalScores p3=4,p1=2,p2=1 | finalScores p3=4,p1=2,p2=1 |
| endingMapId fortress-grid | endingMapId fortress-grid |
| mapCycle 2 | mapCycle 2 |

<!-- @trace
source: add-match-records
updated: 2026-06-13
code:
  - src/game/maps.ts
  - src/RecentMatchRecordsPanel.tsx
  - src/App.tsx
  - server/lobby.ts
  - server/matchRecords.ts
  - server/realtime.ts
  - src/game/types.ts
  - src/realtime/lobbyClient.ts
  - server/gameLoop.ts
  - server/rooms.ts
  - src/realtime/roomClient.ts
  - src/realtime/events.ts
  - server/events.ts
  - src/styles.css
tests:
  - server/__tests__/lobbyStaging.test.ts
  - server/__tests__/realtimeServer.test.ts
  - server/__tests__/roomGameLoop.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/game/__tests__/matchFlow.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - src/realtime/__tests__/lobbyClient.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - src/realtime/__tests__/events.test.ts
  - src/game/__tests__/mapVoting.test.ts
-->

---
### Requirement: Idempotent Production Room Role Cleanup

The room game loop SHALL process explicit leave, browser disconnect, Socket.IO timeout, and repeated cleanup delivery through an idempotent role cleanup path. Cleanup MUST remove only the records owned by the leaving or disconnected socket, MUST recompute active player, pending-player, spectator, ready, map-vote, New Session, and match-result thresholds from remaining records, and MUST delete a gameplay room when no active players, pending players, or spectators remain.

#### Scenario: Gameplay hoster leave uses active player semantics

- **WHEN** Alice created room Alpha as hoster before gameplay started
- **WHEN** Alpha is already a playing room with Alice as an active player
- **WHEN** Alice leaves through the visible Lobby action or disconnects
- **THEN** the server processes Alice through active player cleanup
- **THEN** the server does not apply staging hoster-close behavior to the playing room
- **THEN** the room continues if at least two active players remain after Alice is removed
- **THEN** the room becomes non-playable or is removed according to the remaining active, pending, and spectator records when fewer than two active players remain

#### Scenario: Repeated leave and disconnect cleanup is idempotent

- **WHEN** a socket emits leave-room for room Alpha
- **WHEN** the same socket later reaches Socket.IO disconnect cleanup for room Alpha
- **THEN** the first cleanup removes that socket's room role records
- **THEN** the second cleanup finds no remaining role records for that socket
- **THEN** room Alpha does not gain duplicate broadcasts, duplicate removed players, duplicate pending reservations, or stale spectator records

#### Scenario: Pending player cleanup preserves active gameplay

- **WHEN** Carol is a pending player in room Alpha with reserved player id p3
- **WHEN** Carol leaves, disconnects, or times out before promotion
- **THEN** the server removes Carol's pending reservation
- **THEN** p3 becomes available for a later pending-player join when capacity allows
- **THEN** active player slots, GameState, scores, ready state, map votes, and match records are unchanged by Carol's cleanup

#### Scenario: Spectator cleanup preserves active gameplay

- **WHEN** Eve is a spectator in room Alpha
- **WHEN** Eve leaves, disconnects, or times out
- **THEN** the server removes Eve from the spectator list
- **THEN** active player slots, pending reservations, GameState, scores, ready state, map votes, and match records are unchanged by Eve's cleanup

#### Scenario: Empty gameplay room is deleted

- **WHEN** cleanup removes the final active player, pending player, and spectator from room Alpha
- **THEN** the room registry no longer contains Alpha as an active gameplay room
- **THEN** the lobby room list no longer contains Alpha
- **THEN** a future room named Alpha starts with a new room record and no inherited GameState, ready state, map votes, participants, pending players, spectators, or match-ended payload

<!-- @trace
source: fix-production-url-and-stale-lobby-cleanup
updated: 2026-06-13
code:
  - dist-server/maps/split-field/map.json
  - public/maps/split-field/map.json
  - src/styles.css
  - public/maps/fortress-grid/map.json
  - src/App.tsx
  - zbpack.json
  - src/game/mapPackageSchema.ts
  - dist-server/maps/desert-base/map.json
  - public/maps/catalog.json
  - public/maps/desert-base/map.json
  - tsconfig.node.json
  - dist-server/maps/crossfire/map.json
  - dist-server/index.js
  - src/realtime/roomClient.ts
  - public/maps/training-yard/map.json
  - src/realtime/lobbyClient.ts
  - zeabur-persistent.template.yaml
  - scripts/zeabur-smoke.mjs
  - server/events.ts
  - package.json
  - vite.server.config.ts
  - AGENTS.md
  - src/realtime/events.ts
  - server/realtime.ts
  - dist-server/maps/fortress-grid/map.json
  - server/lobby.ts
  - vite.server.config.js
  - dist-server/maps/training-yard/map.json
  - public/maps/crossfire/map.json
  - src/game/maps.ts
  - src/game/types.ts
  - server/rooms.ts
  - dist-server/maps/catalog.json
  - vite.server.config.d.ts
  - docs/deployment/zeabur.md
  - CLAUDE.md
  - server/gameLoop.ts
  - src/RecentMatchRecordsPanel.tsx
  - src/game/render.ts
  - server/matchRecords.ts
tests:
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - server/__tests__/roomGameLoop.test.ts
  - src/game/__tests__/mapPackageSchema.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/game/__tests__/mapVoting.test.ts
  - src/realtime/__tests__/lobbyClient.test.ts
  - server/__tests__/lobbyStaging.test.ts
  - src/game/__tests__/matchFlow.test.ts
  - src/game/__tests__/render.test.ts
  - server/__tests__/realtimeServer.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/realtime/__tests__/events.test.ts
-->