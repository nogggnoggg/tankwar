## 1. Shared Contracts And Game Helpers

- [x] 1.1 Implement Room Event Contracts for role values player, pending-player, and spectator, plus pendingPlayers snapshots in src/realtime/events.ts, server/events.ts, and related type imports; verify with TypeScript coverage in npm run build and targeted contract assertions in room/lobby tests.
- [x] 1.2 Implement Treat room capacity as a maximum player slot count in shared player-id and GameState helper paths so partial active rosters contain only promoted player ids and unused capacity remains available; verify with unit tests that capacity 4 can start with p1/p2 and later expand to p3/p4 without missing tanks, scores, inputs, ready voters, or map voters.

## 2. Server Lobby And Room Membership

- [x] 2.1 Implement Lobby Room Creation And Room List, Room Staging Ready Gate, and Room Game Loop Staging Boundary so waiting rooms start with at least two current participants when all current participants are ready, while one ready participant and not-all-ready rooms remain waiting; verify in server/__tests__/lobbyStaging.test.ts with capacity 4, 5, and 6 partial-start cases.
- [x] 2.2 Implement Room Membership And Setup and Model pending players as reserved next-round participants in server/rooms.ts so initial active players come from current ready participants in join order and late joins reserve the next pN slot while capacity remains open; verify in server/__tests__/variablePlayerRoomsSpectators.test.ts that Carol gets p3 and Dana gets p4 in join order.
- [x] 2.3 Implement Lobby Pending And Spectator Entry For Playing Rooms and Keep spectators separate from pending players after capacity is exhausted so active plus pending occupancy controls whether a late join receives pending-player or spectator; verify with server tests that over-capacity Eve receives role spectator and cannot change active players, pending reservations, scores, ready state, map votes, or GameState.

## 3. Server Round Flow And Cleanup

- [x] 3.1 Implement Server-Authoritative Game Loop command gating so active players can drive their tanks, while pending players, pure spectators, and hit-eliminated round spectators cannot mutate current-round movement, projectiles, ready state, map votes, finalScores, or match results; verify with server room tests for player input, pending input, spectator input, and eliminated-player input.
- [x] 3.2 Implement Room Round And Map-Cycle Flow and Promote pending players only at server-owned round boundaries so pending players are promoted at next same-map round start or next map-cycle start without pressing Ready or voting; verify tests for one pending player, two pending players, round-over promotion, and map-vote promotion.
- [x] 3.3 Implement Match Completion Event semantics so ranked results include promoted active players only and exclude pending players that never reached an active round; verify server match-ended tests assert participants, finalScores, winnerPlayerId, winnerClientId, timestamps, durationMs, roundsPerMap, endingMapId, and mapCycle.
- [x] 3.4 Implement Disconnect And Room Cleanup for active players, pending reservations, and spectators so active disconnect keeps existing abandon semantics, pending disconnect frees reservedPlayerId, spectator disconnect leaves gameplay unchanged, and empty rooms release resources; verify with Socket.IO disconnect tests and no lingering tick broadcasts.

## 4. Browser Handoff And UI State

- [x] 4.1 Implement Browser Room Client Mode and Use the lobby socket path for lobby-started gameplay handoff so server:room-joined and server:room-state from a staging-started room update the visible room state and transition players from staging to gameplay; verify in src/realtime/__tests__/lobbyClient.test.ts or src/realtime/__tests__/roomClient.test.ts that the UI state does not depend on a separate unjoined room socket.
- [x] 4.2 Implement Room Exit Kick And Close, Visible Room Staging Preparation Page, and Clear local staging state on membership loss and exit acknowledgements so a non-hoster Exit Room returns that client to lobby and removes stale Ready, Exit Room, Kick, and staging controls; verify with frontend realtime tests and a manual served-browser assertion.
- [x] 4.3 Render pending-player and spectator roles in src/App.tsx and src/styles.css so pending players see reserved slot and non-interactive current-round state, spectators see spectator state, and active players keep slot-independent WASD/Space controls; verify with frontend tests or served-browser screenshots that gameplay, pending, spectator, scoreboard, and controls do not overlap on desktop or narrow viewports.

## 5. Verification And Handoff

- [x] 5.1 Satisfy Room Game Loop Verification by adding or updating automated tests for partial start, pending player promotion, over-capacity spectator assignment, command rejection, disconnect cleanup, hit-player spectating, map voting, and ranked match results; verify by running npm test.
- [x] 5.2 Satisfy Lobby Partial Start And Exit Verification with a served-browser smoke flow: two browsers start a capacity 4 room, a third browser joins as pending-player and becomes active next round, an over-capacity join becomes spectator, and a non-hoster exits staging back to lobby; verify the observed UI state and record any manual notes in the apply summary.
- [x] 5.3 Satisfy Roadmap Records Partial-Start Phase 5 Correction by keeping openspec/changes/fix-partial-room-start-pending-player-join/specs/tank-game-roadmap/spec.md aligned with the implemented behavior and by checking that Phase 6 handoff excludes unpromoted pending players from persisted match participants; verify with spectra analyze fix-partial-room-start-pending-player-join --json and spectra validate fix-partial-room-start-pending-player-join.
- [x] 5.4 Run the final quality gate with npm test and npm run build after all implementation tasks pass, then summarize the tested behaviors and any residual manual verification gaps.
