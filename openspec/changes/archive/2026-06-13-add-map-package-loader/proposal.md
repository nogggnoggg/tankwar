## Why

Maps are currently hard-coded in a TypeScript local map catalog, so adding or maintaining a map requires code, type, and test changes. Phase 5.5 already added multiplayer starting-map selection, so the project needs a stable map package contract before Phase 6 match records and Phase 7 deployment depend on map identity and asset paths.

## What Changes

- Add static map package loading from public/maps/catalog.json and public/maps/<map-id>/map.json.
- Convert the four existing maps into starter map packages while preserving training-yard, crossfire, fortress-grid, and split-field gameplay behavior.
- Define a map package schema that separates visual assets, collision/gameplay data, spawns, metadata, and optional extension files.
- Add a map loader/registry boundary for catalog loading, validation, asset path resolution, default fallback, and clone-safe MapDefinition output.
- Update local practice, lobby Create Room, staging, room game loop, and map voting to use one validated map catalog.
- Update the roadmap so add-map-package-loader sits after Phase 5.5 and before Phase 6 match records, with Phase 6/7 inheriting the map package contract.

## Non-Goals

- No user-uploaded maps, online marketplace, map review workflow, or database storage.
- No full map editor.
- No image-pixel-derived collision; collision remains JSON gameplay data.
- No changes to roundsPerMap, map-cycle voting, New Session consensus, or match result ranking rules.

## Capabilities

### New Capabilities

- map-package-loader: Defines static map package folder layout, catalog loading, schema validation, asset references, fallback behavior, and the shared client/server map registry contract.

### Modified Capabilities

- tank-game-roadmap: Adds add-map-package-loader between Phase 5.5 and Phase 6 and updates later phase handoff and required current specs.
- lobby-room-staging: Changes Create Room and staging map metadata to come from the validated map package catalog.
- room-game-loop: Changes server-authoritative gameplay setup and map-vote eligible maps to use the validated map package catalog.
- variable-player-rooms-spectators: Preserves four starter maps for 4-6 player gameplay while allowing future valid package maps without hard-coded MapId union growth.

## Impact

- Affected specs: map-package-loader, tank-game-roadmap, lobby-room-staging, room-game-loop, variable-player-rooms-spectators
- Affected code:
  - New: public/maps/catalog.json, public/maps/training-yard/map.json, public/maps/crossfire/map.json, public/maps/fortress-grid/map.json, public/maps/split-field/map.json, src/game/mapCatalog.ts, src/game/mapPackageSchema.ts, server/mapCatalog.ts
  - Modified: src/game/maps.ts, src/game/types.ts, src/game/defaultState.ts, src/game/match.ts, src/game/render.ts, src/App.tsx, src/realtime/events.ts, server/gameLoop.ts, server/lobby.ts, server/rooms.ts, server/index.ts, vite.config.ts
  - Removed: none
