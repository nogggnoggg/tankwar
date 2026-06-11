## 1. Roadmap And Existing Contract

- [x] [P] 1.1 Deliver `Roadmap Tracks Phase 4 Server Player Panel Refinement` by updating `openspec/specs/tank-game-roadmap/spec.md` so Phase 4 records `add-lobby-server-player-panel` as active during apply, clears stale active wording for archived `separate-lobby-screen-ux`, keeps Phase 5 planned, and is verified by content review plus `spectra validate add-lobby-server-player-panel`.
- [x] [P] 1.2 Confirm the Server Players panel uses the existing lobby contract by checking `ServerLobbyStatePayload.players` and `LobbyPlayerSnapshot.inRoomId`; completion is verified when no new socket event or server storage task is needed and existing lobby server tests still pass.

## 2. Lobby Presence UI

- [x] 2.1 Deliver `Lobby Server Player Presence Panel` by rendering a distinct Server Players panel from `lobbyState.players` with total, lobby, and in-room counts; verify with a served-browser state containing at least one lobby player and one room player.
- [x] 2.2 Deliver status-colored player names for `Lobby Server Player Presence Panel` by showing `inRoomId === null` players with the default white treatment and `inRoomId !== null` players with a non-white accent treatment; verify with browser inspection or screenshot after one player creates or joins a room.
- [x] 2.3 Deliver the desktop three-panel lobby layout for `Lobby Server Player Presence Panel` by making the rooms area narrower, placing Server Players between rooms and Lobby Chat, and preserving the chat composer; verify with a desktop served-browser screenshot.
- [x] 2.4 Deliver the narrow responsive order for `Lobby Server Player Presence Panel` by stacking rooms, Server Players, and Lobby Chat without overlap; verify with a narrow served-browser screenshot or equivalent browser viewport check.
- [x] 2.5 Deliver compact Open Rooms behavior for `Lobby Server Player Presence Panel` by making open rooms render as content-height rows that do not stretch to fill unused vertical space; verify with two open rooms in the served browser.

## 3. Verification And Artifact Hygiene

- [x] 3.1 Verify existing lobby behavior remains intact by running relevant lobby and realtime tests, including `server/__tests__/lobbyStaging.test.ts` and `src/realtime/__tests__/lobbyClient.test.ts`, and confirm display name, chat, create room, join room, ready gate, kick, exit, and room close behavior still pass.
- [x] 3.2 Verify build and browser UX by running `npm run build`, serving the realtime app, and checking default lobby, desktop layout, narrow layout, player status colors, compact room rows, and that Phase 5 gameplay or spectator behavior is not introduced.
- [x] 3.3 Verify Spectra artifacts and mojibake safety by running `spectra analyze add-lobby-server-player-panel --json`, `spectra validate add-lobby-server-player-panel`, and a search for placeholder or mojibake patterns in the change artifacts and updated specs; pass criteria are no Critical or Warning analyzer findings, validation success, and no runs of question-mark mojibake, replacement characters, or common placeholder tokens in those artifacts.
