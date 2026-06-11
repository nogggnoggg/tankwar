## Why

Phase 4 is currently recorded as an active lobby room staging phase, but the actual playable game flow still does not reliably present the lobby-first experience described by the roadmap. This corrective change is needed before Phase 5 so the project has a real, user-visible lobby, room list, and staging handoff rather than only partial contracts or diagnostic realtime controls.

## What Changes

- Complete the actual browser lobby-first flow for Phase 4: display name entry, lobby chat, Create Room, 4/5/6-player capacity selection, joinable room list, room staging page, ready gate, Exit Room, hoster-only kick, and room closed or kicked notifications.
- Make the lobby flow the multiplayer entry surface users can actually use from the game UI, while preserving local-only play when realtime is unavailable.
- Keep diagnostic Socket.IO status separate from lobby player count, room participant count, and room readiness.
- Correct Phase 4 roadmap/spec wording so it distinguishes current incomplete Phase 4 state from the completion criteria that this corrective proposal will satisfy.
- Add verification that exercises the actual served game UI, not only shared event types or low-level Socket.IO tests.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `tank-game-roadmap`: Record this corrective Phase 4 proposal and keep Phase 5 blocked until the actual lobby-first staging flow is playable.
- `lobby-room-staging`: Tighten the requirements around visible browser lobby workflow, staging page behavior, notifications, and acceptance checks.
- `realtime-server`: Clarify that lobby player/session state must be driven by lobby participation events and must not be inferred from diagnostic realtime sockets.

## Impact

- Affected specs: tank-game-roadmap, lobby-room-staging, realtime-server
- Affected code:
  - Modified: src/App.tsx, src/styles.css, src/realtime/lobbyClient.ts, src/realtime/events.ts, server/lobby.ts, server/realtime.ts, server/rooms.ts, server/events.ts
  - New: served browser smoke test helper or test file for the lobby-first browser flow
  - Removed: none
