## 1. Input Sampling Contract

- [x] 1.1 Add a room-client input sampling behavior in `src/game/input.ts` so WASD and Space produce one `PlayerInput` without depending on `PlayerId`; verify in `src/game/__tests__/input.test.ts` that W, S, A, D, and Space map to `moveForward`, `moveBackward`, `turnLeft`, `turnRight`, and `fire`.
- [x] 1.2 Preserve the `Local Keyboard Controls` local-only same-window profiles so `sampleInputs` still outputs `p1` WASD/Space and `p2` Arrow keys/Enter; verify with existing and added `sampleInputs` tests that both profiles still work.

## 2. Browser Room Client Mode Wiring

- [x] 2.1 Update the `Browser Room Client Mode` frame flow in `src/App.tsx` so joined and playing room clients send room-client WASD/Space input instead of selecting local-only `p1` or `p2` controls from `roomSnapshot.playerId`; verify by code review that a `p2` room assignment no longer requires Arrow keys/Enter.
- [x] 2.2 Keep the existing `client:player-input` payload and server slot assignment unchanged so the server still applies input to the socket's assigned `p1` or `p2`; verify with `npm test` that realtime event contract and room client tests remain green.

## 3. Specs And Roadmap History

- [x] 3.1 Confirm the `room-game-loop` delta for `Browser Room Client Mode` states every room client uses WASD/Space for the assigned slot and that no new `room-client-controls` current spec is introduced; verify with `spectra validate standardize-room-client-controls`.
- [x] 3.2 Confirm the `tank-game-roadmap` delta for `Roadmap Records Phase Handoff` records `standardize-room-client-controls` as a post-Phase-3 manual testing correction and that `Local Keyboard Controls` is scoped to local-only same-window play; verify by artifact content review.

## 4. Verification

- [x] 4.1 Run `npm test` and confirm input tests, room client tests, and realtime contract tests pass, including a room-client WASD/Space test covering a `p2` assignment scenario.
- [x] 4.2 Run `npm run build` and confirm the React/Vite build passes with no TypeScript errors in the room mode input wiring.
- [x] 4.3 Run `spectra analyze standardize-room-client-controls --json` and `spectra validate standardize-room-client-controls`; confirm there are no Critical/Warning findings or validation errors.
- [x] 4.4 Manually join the same room from two browser pages and confirm both `p1` and `p2` clients can control their assigned tanks with WASD/Space, then confirm a non-room local-only session still uses `p1` WASD/Space and `p2` Arrow keys/Enter.
