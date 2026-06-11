## 1. Roadmap And Spec Alignment

- [x] 1.1 Deliver `Roadmap Tracks Phase 4 Lobby UX Refinement` by updating `openspec/specs/tank-game-roadmap/spec.md` so Phase 4 records `separate-lobby-screen-ux` as active UX corrective work during apply and Phase 5 remains planned until independent lobby and staging screens are verified; verify by content review and `spectra validate separate-lobby-screen-ux`.

## 2. Screen State And Player Entry

- [x] 2.1 Deliver `Introduce Explicit App Screen State` and `Independent Lobby Screen` so the served app default URL renders a full-page lobby first, with no gameplay canvas, HUD, local match setup, or diagnostics visible behind it; verify with served-app browser smoke against `http://127.0.0.1:3000/`.
- [x] 2.2 Preserve local-only practice through the lobby-first shell so choosing Local Practice opens the existing local pre-match setup and local gameplay can still start with rounds-per-map and starting-map controls; verify with browser smoke plus `npm run build`.

## 3. Lobby Layout And Chat

- [x] 3.1 Deliver `Use Rooms Plus Chat Layout` so the full-page lobby presents player name, connection status, player and room counts, Create Room, capacity choices `4`, `5`, `6`, open room list, notifications, Local Practice, and a dedicated chat panel without playfield overlap; verify with desktop and narrow-viewport browser assertions.
- [x] 3.2 Deliver `Expanded Lobby Chat Panel` so the frontend renders the server-provided `recentChatMessages` history in order beyond three messages and keeps the chat composer usable while the history scrolls; verify with a served-app browser smoke that sends at least five lobby chat messages and observes all five in order.

## 4. Staging Screen Behavior

- [x] 4.1 Deliver `Independent Room Staging Screen` so creating or joining a lobby room transitions to a full-page preparation screen showing room identity, status, participant count, capacity slots, participant display names, hoster marker, ready/waiting states, Ready, Exit Room, and hoster-only Kick controls; verify with multi-client Socket.IO setup plus served-app browser assertions.
- [x] 4.2 Preserve Phase 4 staging outcomes so ready-to-start remains the boundary and exit, kicked, and room-closed notifications return affected players to the full-page lobby; verify with `server/__tests__/lobbyStaging.test.ts` and a browser smoke covering ready, kick, exit, and hoster close.

## 5. Diagnostics And Contracts

- [x] 5.1 Deliver `Make Diagnostics Debug-Only` so realtime diagnostics, test message sending, and direct `Join 1v1` controls are hidden at the default URL and visible only when the served app is opened with `debug=1`; verify with browser assertions for both URLs.
- [x] 5.2 Deliver `Keep Realtime Contracts Stable` so the UX refactor does not change Socket.IO event names, payload shapes, lobby room lifecycle semantics, or server chat retention behavior; verify with `src/realtime/__tests__/events.test.ts`, `src/realtime/__tests__/lobbyClient.test.ts`, and existing multi-client lobby staging tests.

## 6. Final Verification

- [x] 6.1 Run final verification for `separate-lobby-screen-ux`: relevant Vitest suites, `npm run build`, served-app browser smoke for lobby-first and debug-panel behavior, `spectra analyze separate-lobby-screen-ux --json`, `spectra validate separate-lobby-screen-ux`, and a search for placeholder or mojibake patterns in change artifacts and updated specs.
