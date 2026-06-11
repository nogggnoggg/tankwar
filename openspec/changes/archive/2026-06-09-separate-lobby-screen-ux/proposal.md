## Why

The current Phase 4 lobby is technically functional but appears as a small overlay on top of the active game screen. It blocks the playfield, competes with local setup controls, and makes the multiplayer entry feel like a debug panel instead of the primary player flow.

The chat surface also renders only the last three visible messages in a cramped panel even though the server already retains up to 50 recent lobby messages.

## What Changes

- Make the served app open on a full-page multiplayer lobby instead of rendering the lobby as an overlay on the playfield.
- Move room staging into a separate full-page preparation screen after a player creates or joins a room.
- Use a rooms-and-chat lobby layout: room creation and open rooms are the primary work area, and lobby chat receives a dedicated scrollable panel.
- Render the existing recent lobby chat history beyond three rows, using the current server-provided recent message payload.
- Move realtime diagnostics, test message sending, and direct 1v1 room join controls behind a development-only panel enabled by a debug URL flag.
- Preserve local-only practice play through a secondary local play entry from the lobby-first shell.
- Correct the roadmap so Phase 4 records this UX corrective refinement and Phase 5 remains planned until independent lobby and staging screens are verified.

## Non-Goals

- Do not implement Phase 5 4-6 player gameplay.
- Do not add spectator mode, hit-player spectating, match records, persistence, accounts, or durable player profiles.
- Do not change Socket.IO event names, payload contracts, or server lobby room lifecycle semantics.
- Do not replace lobby chat with room-specific chat in this change.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- lobby-room-staging: require lobby and room staging to be independent player screens rather than playfield overlays, expand visible chat history, and hide diagnostics from the normal player flow.
- tank-game-roadmap: record this Phase 4 UX corrective refinement and keep Phase 5 planned until the independent lobby and staging UX is verified.

## Impact

- Affected specs: lobby-room-staging, tank-game-roadmap
- Affected code:
  - New: none
  - Modified: src/App.tsx, src/styles.css, server/__tests__/lobbyStaging.test.ts, src/realtime/__tests__/lobbyClient.test.ts
  - Removed: none
