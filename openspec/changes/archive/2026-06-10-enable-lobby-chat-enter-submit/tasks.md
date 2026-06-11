## 1. Test Coverage

- [x] 1.1 Add `src/realtime/__tests__/lobbyChatComposer.test.ts` for `Lobby Chat Keyboard Submission` so Enter submits only when the lobby is available, the message is non-whitespace, and IME composition is inactive; verify first with `npm test -- src/realtime/__tests__/lobbyChatComposer.test.ts` failing before implementation and passing after implementation.

## 2. Implementation

- [x] 2.1 Add `src/realtime/lobbyChatComposer.ts` with focused helpers for sendability and Enter-key submission decisions so empty text, unavailable lobby, non-Enter keys, and active composition are rejected; verify with `npm test -- src/realtime/__tests__/lobbyChatComposer.test.ts`.
- [x] 2.2 Wire `src/App.tsx` Lobby Chat input and Chat button to the helper so Enter uses the same send path as the button, prevents default only for sendable Enter submissions, clears only after sendable submissions, and keeps disabled state aligned; verify with `npm run build` and a code review of the `Lobby Chat Keyboard Submission` paths.

## 3. Validation

- [x] 3.1 Run focused realtime tests covering the new composer helper and existing lobby chat client send behavior; verify with `npm test -- src/realtime/__tests__/lobbyChatComposer.test.ts src/realtime/__tests__/lobbyClient.test.ts`.
- [x] 3.2 Run Spectra artifact checks for this change so the proposal, spec delta, and tasks remain consistent; verify with `spectra analyze enable-lobby-chat-enter-submit --json` and `spectra validate enable-lobby-chat-enter-submit`.
