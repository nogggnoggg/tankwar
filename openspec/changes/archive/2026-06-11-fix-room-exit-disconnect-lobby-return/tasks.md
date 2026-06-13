## 1. Red Tests

- [x] [P] 1.1 Add server coverage for Gameplay Room Leave Cleanup and Role-Based Gameplay Leave Cleanup where an active player explicitly emits client:leave-room from a playing room, including the original hoster, and verify the remaining client receives server:room-state with roomStatus abandoned by running npm test -- server/__tests__/lobbyStaging.test.ts.
- [x] [P] 1.2 Add server coverage for Gameplay Room Leave Cleanup where pending-player and spectator clients explicitly leave a playing room, and verify their records are removed while active GameState, scores, ready state, and map votes remain unchanged by running npm test -- server/__tests__/variablePlayerRoomsSpectators.test.ts.
- [x] [P] 1.3 Add frontend realtime coverage for Visible Lobby Return From Gameplay Room and Frontend Clears Room Mode On Lobby Return so lobby-started active, pending-player, spectator, and abandoned room states clear stale roomId values after Lobby return or membership loss; verify with npm test -- src/realtime/__tests__/lobbyClient.test.ts src/realtime/__tests__/roomClient.test.ts.

## 2. Server Cleanup

- [x] 2.1 Implement Reuse Existing Leave Event in server/lobby.ts so client:leave-room dispatches playing rooms to room gameplay cleanup before staging hoster close semantics, while staging hoster exit still closes staging rooms; verify with npm test -- server/__tests__/lobbyStaging.test.ts.
- [x] 2.2 Implement Role-Based Gameplay Leave Cleanup in server/rooms.ts so explicit leave and Socket.IO disconnect share idempotent cleanup for active players, pending players, and spectators, including abandoned state broadcast and empty-room resource cleanup; verify with npm test -- server/__tests__/lobbyStaging.test.ts server/__tests__/variablePlayerRoomsSpectators.test.ts.
- [x] 2.3 Preserve Keep Room Abandonment Visible To Remaining Clients by keeping server:room-state with roomStatus abandoned as the remaining-client signal rather than server:room-closed for playing rooms; verify the active-player leave and hoster-leave tests assert server:room-state and do not rely on server:room-closed.

## 3. Frontend Lobby Return

- [x] [P] 3.1 Implement Frontend Clears Room Mode On Lobby Return in src/App.tsx so the visible Lobby action emits leave intent for the current lobby-started room, clears roomClientState and room state source, keeps the lobby socket usable, and renders the full lobby screen; verify with the frontend realtime tests from task 1.3 and a manual assertion that activeScreen becomes lobby after Lobby click.
- [x] [P] 3.2 Update src/realtime/lobbyClient.ts and src/realtime/roomClient.ts state handling so room closed, membership loss, disconnect, match-ended clearing, and duplicate leave paths do not retain stale roomId for the previous room; verify with npm test -- src/realtime/__tests__/lobbyClient.test.ts src/realtime/__tests__/roomClient.test.ts.

## 4. Full Verification

- [x] 4.1 Run npm test and verify existing multiplayer, pending-player, spectator, New Session, lobby staging, and Local Practice tests still pass.
- [x] 4.2 Run npm run build and verify TypeScript plus Vite build pass without new Socket.IO event names, payload changes, or Local Practice regressions.
