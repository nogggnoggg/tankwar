## Why

Phase 6 needs completed multiplayer match results to survive beyond the transient room event so players can review recent outcomes from the frontend and Phase 7 deployment has a concrete records contract to validate online. The current Phase 5 server emits ranked server:match-ended payloads but intentionally does not persist them anywhere.

## What Changes

- Add a match-records capability that persists one record per completed multiplayer match from the existing ranked ServerMatchEndedPayload shape.
- Add recent match read behavior so browser clients can request and render the latest completed match records.
- Extend shared realtime payload contracts with JSON-compatible match-record request and response events.
- Update the room game loop contract so a completed room match stores exactly one record, without changing the existing server:match-ended broadcast semantics.
- Update the roadmap so Phase 6 is recorded as the completed source of truth for match records and Phase 7 deployment depends on it.
- Keep the implementation local-MVP friendly: no external database dependency is introduced in this change.

## Capabilities

### New Capabilities

- `match-records`: Persistent completed-match record storage, recent match reads, frontend recent-results display, and verification for Phase 6.

### Modified Capabilities

- `tank-game-roadmap`: Record Phase 6 completion and make Phase 7 depend on the match-records spec.
- `realtime-server`: Add shared match-record request/response payloads and serializable event names.
- `room-game-loop`: Persist exactly one match record when a room emits server:match-ended.

## Impact

- Affected specs: match-records, tank-game-roadmap, realtime-server, room-game-loop
- Affected code:
  - New: server/matchRecords.ts, server/__tests__/matchRecords.test.ts
  - Modified: server/gameLoop.ts, server/rooms.ts, server/realtime.ts, server/events.ts, src/realtime/events.ts, src/realtime/lobbyClient.ts, src/App.tsx, src/styles.css, src/realtime/__tests__/events.test.ts, src/realtime/__tests__/lobbyClient.test.ts, server/__tests__/roomGameLoop.test.ts
  - Removed: none
- Dependencies: no new npm package is required; storage uses Node.js standard library file I/O behind a small server-side repository interface.
