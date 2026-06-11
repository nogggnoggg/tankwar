## Context

Phase 4 is already implemented in the current codebase: players can set lobby names, create 4/5/6-player staging rooms, join from the room list, mark ready, reach `ready-to-start`, leave or be kicked from staging, and view the Server Players panel. The existing code evidence is `LobbyRoomCapacity = 4 | 5 | 6`, `LobbyRoomStatus = "waiting" | "ready-to-start"`, and the lobby/staging implementation in `server/lobby.ts`, `src/realtime/lobbyClient.ts`, and `src/App.tsx`.

Gameplay is not yet implemented for those 4/5/6-player staged rooms. The current gameplay model remains the Phase 3 two-player room loop: `PlayerId` is only `p1 | p2`, `PLAYER_IDS` is `["p1", "p2"]`, `RoomPlayersSnapshot` is keyed by those two ids, `RoomGame` waits for two assigned players, and `ServerMatchEndedPayload` still uses the old winner/loser pair. Phase 5 therefore consumes the completed Phase 4 staging handoff and replaces the Phase 3 p1/p2 gameplay boundary for lobby-started rooms, while Local Practice remains the existing browser-local 1v1 flow.

The overlap check for this proposal is intentional:

- Already completed and reused: lobby display names, lobby chat, Create Room, capacity validation for 4/5/6, visible room list, room staging page, ready gate to `ready-to-start`, exit/kick/close semantics, Server Players panel, and Local Practice entry.
- Not yet completed and owned by Phase 5: p1-p6 game state, capacity-derived gameplay rosters, authoritative room ticks for more than two players, late-join spectator role, hit-player round spectating, spectator-safe input handling, and ranked multiplayer match-ended payloads.

## Goals / Non-Goals

**Goals:**

- Start server-authoritative gameplay from an already completed Phase 4 staging room after the room is full and every participant is ready.
- Extend lobby-started multiplayer room player slots from fixed p1/p2 assumptions to p1 through p6, using the room capacity to select the first N slots.
- Add a spectator role for clients who join after gameplay starts, with room state and match-ended updates but no gameplay input, ready, or map-vote authority.
- Move hit players into round spectator state until the round resets, while remaining active players continue the current round.
- Define the ranked multiplayer match result shape that Phase 6 can persist instead of the old 1v1 winner/loser-only payload.
- Preserve Local Practice as the existing browser-local 1v1 flow with current p1/p2 controls, map-cycle flow, and map voting.

**Non-Goals:**

- Do not reimplement the completed Phase 4 lobby/staging UI, room creation, capacity validation, ready gate, exit/kick/close behavior, or Server Players panel except where a narrow handoff change is required to start gameplay or allow spectator joins.
- Do not implement match records, leaderboards, account login, reconnect/resume, cross-process room storage, database storage, or Zeabur deployment.
- Do not add capacities outside 4, 5, or 6.
- Do not add AI players, teams, spectator chat, free camera selection, or new remote map sources.
- Do not restore the Phase 3 direct debug room entry as the primary player flow; the primary multiplayer entry remains the completed Phase 4 lobby/staging flow.

## Decisions

### Use participant-derived player slots p1 through p6

Active multiplayer slots come from the staging room participants in join order. A capacity 4 room uses p1-p4, a capacity 5 room uses p1-p5, and a capacity 6 room uses p1-p6. The game constants expose the full supported multiplayer slot list and local-only helpers continue to use the first two slots.

Rationale: staging already owns room capacity and participant order, so deriving slots from that record avoids a second source of truth. The alternative was to keep the Phase 3 p1/p2 room loop and add synthetic sub-rooms, but that would fail the visible 4/5/6 player gameplay requirement and make Phase 6 result records ambiguous.

### Start gameplay from ready-to-start staging state

The lobby/staging manager remains the authority for room creation, capacity validation, hoster, participants, and ready state. When a room becomes ready-to-start, it hands the normalized room id, room name, capacity, setup snapshot, and ordered participants to the room gameplay manager. The room gameplay manager starts the authoritative `RoomGame`, joins participant sockets to the gameplay room channel, and broadcasts the first `server:room-state` snapshot.

Rationale: the existing staging flow is already verified as the user-facing room preparation surface. The alternative was to require players to manually join a separate gameplay room id after staging, but that would reintroduce the Phase 3 debug-style entry that Phase 4 replaced.

### Treat spectators as a room role, not a player slot

A room connection has a role: active player slot or spectator. Late joiners after gameplay starts are added to the room channel as spectators with no `playerId`. Spectators receive `server:room-joined`, `server:room-state`, and `server:match-ended`, but server handlers reject spectator `client:player-input`, `client:room-ready`, and `client:map-vote` with `not-in-room` or `invalid-room-state` room errors.

Rationale: spectator state must not consume capacity, mutate readiness, or change match results. The alternative was to assign late joiners to disconnected slots, but this would make the match roster unstable and would corrupt Phase 6 result records.

### Represent hit players as round spectators until reset

During a playing round, projectile collision eliminates the target tank instead of ending the round immediately. The hit player is marked as spectating for the current round, the shooter receives one score point, and gameplay continues while at least two active tanks remain. The round ends when one active tank remains or no active tanks remain. Round reset restores all original player slots for the next round or next map cycle.

Rationale: this directly matches the user-facing requirement that hit players can spectate until the round ends. The alternative was to end the round on the first hit, which would preserve old 1v1 logic but would not create meaningful 4/5/6 player rounds.

### Produce ranked multi-player match results

At a completed map-cycle boundary, the room ends only when there is a unique score leader. The `server:match-ended` payload contains the room id, timing, rounds per map, ending map id, map cycle, final scores, ordered participant results, and winner player/client ids. If the highest score is tied, the room enters map voting and starts another map cycle after all active player slots vote.

Rationale: Phase 6 needs a durable multi-player record shape. The alternative was to keep `winnerId` and `loserId` only, but that loses all non-winner placements and cannot represent 4/5/6 player matches.

### Verify capacity variants and spectator transitions first

Automated tests cover the gameplay contract before browser smoke checks: capacity 4, 5, and 6 start paths; late-join spectator assignment; spectator input rejection; hit-player spectating; round reset; map vote voters; and multi-player match-ended payload. Browser verification then proves the served lobby/staging UI reaches gameplay and displays player/spectator state without overlap.

Rationale: the riskiest part is the state contract shared by server, game logic, and client. The alternative was to start with visual UI changes, but UI can appear correct while the room contract still emits p1/p2-only state.

## Implementation Contract

**Behavior:** A full Phase 4 staging room with capacity 4, 5, or 6 starts server-authoritative gameplay after every participant is ready. Participants become active player slots in stable join order. A player who joins after gameplay has started becomes a spectator. A player whose tank is hit during a round becomes a round spectator until the round resets. The browser shows player slot, display name, score, alive/spectating state, spectator count, current map, round, map cycle, and match result.

**Interface / data shape:** `PlayerId` expands to p1 through p6, with helpers for local-only p1/p2 and room-capacity player ids. `MapDefinition.spawns`, `GameState.tanks`, `GameState.scores`, `ProjectileState.ownerId`, `roundWinnerId`, `MapVoteState.requiredVoterIds`, and input maps accept the active room player id set. `ServerRoomJoinedPayload` identifies `role` as `player` or `spectator`, with `playerId` set only for player role. `ServerRoomStatePayload` exposes player snapshots with `playerId`, `clientId`, `displayName`, `connected`, and `roundStatus` values, plus spectator snapshots for late joiners. `ServerMatchEndedPayload` exposes `winnerPlayerId`, `winnerClientId`, `participants`, `finalScores`, `startedAt`, `endedAt`, `durationMs`, `roundsPerMap`, `endingMapId`, and `mapCycle`.

**Failure modes:** Unsupported capacity remains rejected by the lobby contract. Spectator input, ready, and map-vote commands are rejected or ignored without mutating `GameState`. A join request for a missing room still receives room-not-found. A spectator disconnect removes only that spectator subscription. Assigned player disconnect cleanup remains server-owned and MUST stop stale timers or broadcasts; this change does not add reconnect/resume behavior.

**Acceptance criteria:** `npm test` verifies 4-, 5-, and 6-player gameplay start; server-authoritative updates for more than two player slots; hit-player spectating; round reset restoring eliminated players; late join spectator assignment; spectator command rejection; map vote voters for active player slots; and ranked multi-player match-ended payload. `npm run build` validates shared event and game types. Served-browser verification proves four browser sessions can create, fill, ready, enter gameplay, show spectator state for a late joiner, and keep Local Practice reachable.

**Scope boundaries:** In scope are `src/game`, `src/realtime`, `server`, lobby-to-room handoff, CSS/layout for the multiplayer gameplay screen, and tests for those contracts. Out of scope are persistence, deployment, authentication, remote maps, AI fill, reconnect, and capacities outside 4/5/6.

## Risks / Trade-offs

- [Risk] Expanding `PlayerId` can accidentally change local-only 1v1 behavior. -> Mitigation: introduce explicit local player helpers and keep existing local tests passing for p1/p2 controls, rendering, match flow, and map voting.
- [Risk] Existing maps only define p1/p2 spawns. -> Mitigation: extend every local `MapDefinition` with p1-p6 spawn points and add tests that each supported capacity has valid non-overlapping spawn data.
- [Risk] Spectators can corrupt gameplay if they share player handlers. -> Mitigation: role-check every input, ready, and map-vote handler before mutating `RoomGame`, and add negative tests for spectator commands.
- [Risk] Multi-player match end can be ambiguous when scores tie. -> Mitigation: use a unique-leader rule; tied top scores continue through existing map voting instead of emitting a match result.
- [Risk] Browser layout can regress on narrow screens when adding player and spectator panels. -> Mitigation: keep gameplay canvas primary, use constrained panels, and verify desktop and narrow served-browser screenshots before archive.
