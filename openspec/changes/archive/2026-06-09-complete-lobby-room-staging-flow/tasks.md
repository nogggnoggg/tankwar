## 1. Roadmap And Spec Correction

- [x] 1.1 Deliver `Roadmap Tracks Phase 4 Corrective Completion` and `Complete the actual served-app lobby workflow before Phase 5` by updating the roadmap row, Phase 4 summary, timeline, and Phase 5 dependency text so Phase 4 remains active corrective work until the served lobby flow is verified; verify by content review of `openspec/specs/tank-game-roadmap/spec.md` and `spectra validate complete-lobby-room-staging-flow`.
- [x] 1.2 Remove archive-generated placeholder wording from `lobby-room-staging` Purpose and align current spec prose with this corrective Phase 4 scope; verify by searching `openspec/specs/lobby-room-staging/spec.md` for placeholder tokens, question-mark mojibake patterns, and the replacement character pattern.

## 2. Realtime Session Boundary

- [x] 2.1 Deliver `Explicit Lobby Player Session Activation` and `Keep diagnostic socket status separate from lobby player state` so `client:hello` and diagnostic sockets do not create lobby players, while lobby profile or room commands activate a lobby player record; verify with server tests covering diagnostic-only socket count separation and registered lobby disconnect cleanup.
- [x] 2.2 Preserve shared lobby event contracts while completing the flow, including profile, lobby state, chat, create room, join lobby room, staging state, ready, leave, kick, room closed, room kicked, and lobby error events; verify with `src/realtime/__tests__/events.test.ts` and TypeScript build.

## 3. Visible Lobby Flow

- [x] 3.1 Deliver `Browser Lobby-First Multiplayer Entry` and `Make lobby-first multiplayer entry explicit in the game UI` so the served app visibly exposes player name, lobby chat, Create Room, room capacity choice, and room list as the primary multiplayer path; verify with browser smoke or an equivalent UI test against the realtime-served built app.
- [x] 3.2 Deliver `Visible Lobby Room Creation And Join Flow` so players can set display names, send lobby chat, create capacity 4/5/6 rooms, see joinable rooms, and join from the visible room list; verify with multi-client Socket.IO tests plus served-app browser assertions for room list and join behavior.
- [x] 3.3 Preserve frontend-only local play while lobby realtime is unavailable, so pre-match setup and local gameplay still work without a Socket.IO server; verify with `npm run build` and a local-only UI/manual assertion or automated client-state test.

## 4. Visible Room Staging Flow

- [x] 4.1 Deliver `Visible Room Staging Preparation Page` so room participants see room identity, capacity, participants, hoster marker, ready/waiting states, Ready, Exit Room, and hoster-only Kick controls; verify with browser smoke or component-level assertions on staging UI state.
- [x] 4.2 Deliver `Stop Phase 4 at ready-to-start staging` so a full room where every participant is ready reaches ready-to-start without creating a 4/5/6 player `GameState` or starting gameplay ticks; verify with server staging tests and existing room game loop tests.
- [x] 4.3 Deliver `Visible Exit Kick And Room Notifications` so hoster kick, non-hoster exit, hoster exit, kicked notification, room closed notification, and return-to-lobby behavior are visible and correct; verify with multi-client server tests and served-app browser smoke.

## 5. Verification And Parking Readiness

- [x] 5.1 Deliver `Served Browser Lobby Flow Verification` and `Verify through both protocol tests and real browser workflow` by running a served-app browser smoke or equivalent automated browser test with four player sessions covering name, create room, join from room list, ready, kick non-ready participant, hoster exit, and notifications; record any browser-tool limitation in the final apply notes if a deterministic fallback is required.
- [x] 5.2 Run final verification for the corrective Phase 4 proposal: relevant Vitest suites, `npm run build`, `spectra analyze complete-lobby-room-staging-flow --json`, `spectra validate complete-lobby-room-staging-flow`, and a search for question-mark mojibake patterns or replacement characters in change artifacts and updated specs; mark complete only when there are no Critical or Warning analyzer findings and no mojibake patterns.
