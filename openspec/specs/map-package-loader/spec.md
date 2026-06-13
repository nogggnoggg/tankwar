# map-package-loader Specification

## Purpose

TBD - created by archiving change 'add-map-package-loader'. Update Purpose after archive.

## Requirements

### Requirement: Static Map Package Layout

The game SHALL define playable maps as static map packages under `public/maps`. The catalog file `public/maps/catalog.json` MUST contain a schema version, a defaultMapId, and an ordered list of package entries. Each package entry MUST identify a mapId and a map manifest path. Each map manifest MUST define mapId, display name, difficulty, arena dimensions, p1 through p6 spawn definitions, obstacle definitions, and asset references for background and preview images when those visual assets exist. The starter package catalog MUST include training-yard, crossfire, fortress-grid, and split-field.

#### Scenario: Catalog declares ordered map packages

- **WHEN** the map package catalog is loaded
- **THEN** the loader reads `public/maps/catalog.json`
- **THEN** the catalog contains a version value
- **THEN** the catalog contains defaultMapId training-yard
- **THEN** the catalog contains package entries for training-yard, crossfire, fortress-grid, and split-field
- **THEN** the loaded map order matches the catalog entry order

#### Scenario: Map manifest defines gameplay data

- **WHEN** a package manifest for fortress-grid is loaded
- **THEN** the manifest mapId is fortress-grid
- **THEN** the manifest contains a display name and difficulty
- **THEN** the manifest contains arena width and height
- **THEN** the manifest contains spawn definitions for p1, p2, p3, p4, p5, and p6
- **THEN** the manifest contains serializable obstacle definitions

#### Scenario: Visual assets are separated from gameplay data

- **WHEN** a map manifest declares assets.background and assets.preview
- **THEN** the loader resolves those asset paths relative to the package directory
- **THEN** the resolved asset paths are exposed as map metadata for UI and rendering
- **THEN** missing visual asset declarations do not invalidate a map that has valid gameplay data

##### Example: package directory

| Path | Required | Purpose |
| ---- | -------- | ------- |
| `public/maps/catalog.json` | yes | Ordered catalog and default map id |
| `public/maps/training-yard/map.json` | yes | Training Yard gameplay data |
| `public/maps/training-yard/background.png` | no | Display background |
| `public/maps/training-yard/preview.png` | no | Map choice preview |
| `public/maps/training-yard/collision.json` | no | Separated collision data |


<!-- @trace
source: add-map-package-loader
updated: 2026-06-13
code:
  - src/game/types.ts
  - public/maps/catalog.json
  - server/matchRecords.ts
  - src/game/maps.ts
  - src/RecentMatchRecordsPanel.tsx
  - server/rooms.ts
  - src/App.tsx
  - public/maps/desert-base/map.json
  - src/game/mapPackageSchema.ts
  - public/maps/fortress-grid/map.json
  - public/maps/split-field/map.json
  - src/realtime/lobbyClient.ts
  - src/realtime/events.ts
  - src/realtime/roomClient.ts
  - src/game/render.ts
  - public/maps/crossfire/map.json
  - public/maps/training-yard/map.json
  - server/events.ts
  - src/styles.css
  - server/gameLoop.ts
  - server/realtime.ts
  - server/lobby.ts
tests:
  - src/game/__tests__/mapPackageSchema.test.ts
  - src/game/__tests__/mapVoting.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - src/realtime/__tests__/events.test.ts
  - server/__tests__/lobbyStaging.test.ts
  - server/__tests__/realtimeServer.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - src/realtime/__tests__/lobbyClient.test.ts
  - src/game/__tests__/render.test.ts
  - server/__tests__/roomGameLoop.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/game/__tests__/matchFlow.test.ts
-->

---
### Requirement: Map Package Validation

The map package loader SHALL validate raw catalog and manifest data before exposing maps to gameplay. A valid map MUST have a unique non-empty mapId, a non-empty display name, a supported difficulty value, positive arena dimensions, p1 through p6 spawn definitions, finite spawn coordinates and rotations, and finite obstacle rectangles with positive sizes. The default map package MUST be valid. Invalid non-default packages MUST be excluded from the exposed catalog with deterministic validation diagnostics.

#### Scenario: Valid package enters catalog

- **WHEN** a map package has mapId desert-base, name Desert Base, difficulty normal, positive arena dimensions, p1 through p6 spawns, and valid obstacle rectangles
- **THEN** the loader includes desert-base in the validated map catalog
- **THEN** isSupportedMapId returns true for desert-base
- **THEN** getMapById returns a clone-safe MapDefinition for desert-base

#### Scenario: Missing spawn invalidates package

- **WHEN** a map package omits the p6 spawn definition
- **THEN** the loader excludes that package from the validated catalog
- **THEN** isSupportedMapId returns false for that package mapId
- **THEN** local practice, Create Room, and map-vote choices do not display that package mapId

#### Scenario: Invalid default map fails startup validation

- **WHEN** catalog defaultMapId is training-yard
- **WHEN** the training-yard package is missing or invalid
- **THEN** catalog validation fails
- **THEN** served multiplayer mode does not accept room creation with an empty or invalid map catalog
- **THEN** validation diagnostics identify the default map failure

##### Example: validation outcomes

| Package input | Expected catalog result | Diagnostic required |
| ------------- | ----------------------- | ------------------- |
| valid desert-base with p1-p6 spawns | included | no |
| missing p6 spawn | excluded | yes |
| obstacle width 0 | excluded | yes |
| duplicate mapId crossfire | excluded after first accepted package | yes |
| invalid defaultMapId | catalog failure | yes |


<!-- @trace
source: add-map-package-loader
updated: 2026-06-13
code:
  - src/game/types.ts
  - public/maps/catalog.json
  - server/matchRecords.ts
  - src/game/maps.ts
  - src/RecentMatchRecordsPanel.tsx
  - server/rooms.ts
  - src/App.tsx
  - public/maps/desert-base/map.json
  - src/game/mapPackageSchema.ts
  - public/maps/fortress-grid/map.json
  - public/maps/split-field/map.json
  - src/realtime/lobbyClient.ts
  - src/realtime/events.ts
  - src/realtime/roomClient.ts
  - src/game/render.ts
  - public/maps/crossfire/map.json
  - public/maps/training-yard/map.json
  - server/events.ts
  - src/styles.css
  - server/gameLoop.ts
  - server/realtime.ts
  - server/lobby.ts
tests:
  - src/game/__tests__/mapPackageSchema.test.ts
  - src/game/__tests__/mapVoting.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - src/realtime/__tests__/events.test.ts
  - server/__tests__/lobbyStaging.test.ts
  - server/__tests__/realtimeServer.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - src/realtime/__tests__/lobbyClient.test.ts
  - src/game/__tests__/render.test.ts
  - server/__tests__/roomGameLoop.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/game/__tests__/matchFlow.test.ts
-->

---
### Requirement: Shared Map Registry Contract

The game SHALL expose a shared validated map registry for client and server consumers. The registry MUST provide ordered map metadata, ordered supported map ids, a validated default map id, getMapById, isSupportedMapId, and clone-safe map definitions. Client UI, local GameState creation, server setup normalization, room GameState creation, and map voting MUST consume this registry instead of parsing raw package JSON independently.

#### Scenario: Registry provides clone-safe definitions

- **WHEN** getMapById returns the split-field map definition
- **WHEN** a caller mutates the returned obstacles or spawn positions
- **THEN** a later getMapById call returns the original split-field obstacle and spawn values
- **THEN** the validated registry state remains unchanged

#### Scenario: Registry replaces hard-coded MapId growth

- **WHEN** a valid additional package with mapId desert-base is present in the catalog
- **THEN** supported map ids include desert-base
- **THEN** TypeScript runtime validation accepts desert-base through isSupportedMapId
- **THEN** adding desert-base does not require extending a literal MapId union with desert-base

#### Scenario: Raw package parsing is isolated

- **WHEN** gameplay code starts a local or room match
- **THEN** gameplay code obtains map definitions from the registry contract
- **THEN** gameplay code does not parse `public/maps/catalog.json` or package `map.json` files directly


<!-- @trace
source: add-map-package-loader
updated: 2026-06-13
code:
  - src/game/types.ts
  - public/maps/catalog.json
  - server/matchRecords.ts
  - src/game/maps.ts
  - src/RecentMatchRecordsPanel.tsx
  - server/rooms.ts
  - src/App.tsx
  - public/maps/desert-base/map.json
  - src/game/mapPackageSchema.ts
  - public/maps/fortress-grid/map.json
  - public/maps/split-field/map.json
  - src/realtime/lobbyClient.ts
  - src/realtime/events.ts
  - src/realtime/roomClient.ts
  - src/game/render.ts
  - public/maps/crossfire/map.json
  - public/maps/training-yard/map.json
  - server/events.ts
  - src/styles.css
  - server/gameLoop.ts
  - server/realtime.ts
  - server/lobby.ts
tests:
  - src/game/__tests__/mapPackageSchema.test.ts
  - src/game/__tests__/mapVoting.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - src/realtime/__tests__/events.test.ts
  - server/__tests__/lobbyStaging.test.ts
  - server/__tests__/realtimeServer.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - src/realtime/__tests__/lobbyClient.test.ts
  - src/game/__tests__/render.test.ts
  - server/__tests__/roomGameLoop.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/game/__tests__/matchFlow.test.ts
-->

---
### Requirement: Catalog Consumers Use Accepted Maps

Local practice, lobby room creation, staging displays, server room setup, and room map voting SHALL use maps accepted by the validated registry. The server MUST treat its validated catalog as authoritative for multiplayer setup. Unsupported selectedStartingMapId values MUST fall back to the validated default map id. GameState.availableMapIds and mapVote.eligibleMapIds MUST contain only accepted map ids.

#### Scenario: Local practice displays package-backed maps

- **WHEN** the browser local practice setup renders
- **THEN** starting map choices are derived from validated map metadata
- **THEN** training-yard, crossfire, fortress-grid, and split-field are visible
- **THEN** any valid additional package map is visible with its display name and difficulty

#### Scenario: Server normalizes unsupported starting map

- **WHEN** a client creates room Alpha with selectedStartingMapId unknown-map
- **THEN** the server accepts the room using the validated default map id
- **THEN** lobby room summary payloads do not expose unknown-map
- **THEN** the room setup availableMapIds contain only validated catalog map ids

#### Scenario: Map vote uses accepted catalog

- **WHEN** room Alpha enters map-vote after a completed map cycle
- **THEN** Alpha mapVote.eligibleMapIds equal Alpha GameState.availableMapIds
- **THEN** every eligible map id is accepted by the registry
- **THEN** invalid package ids and unsupported client-submitted ids are excluded


<!-- @trace
source: add-map-package-loader
updated: 2026-06-13
code:
  - src/game/types.ts
  - public/maps/catalog.json
  - server/matchRecords.ts
  - src/game/maps.ts
  - src/RecentMatchRecordsPanel.tsx
  - server/rooms.ts
  - src/App.tsx
  - public/maps/desert-base/map.json
  - src/game/mapPackageSchema.ts
  - public/maps/fortress-grid/map.json
  - public/maps/split-field/map.json
  - src/realtime/lobbyClient.ts
  - src/realtime/events.ts
  - src/realtime/roomClient.ts
  - src/game/render.ts
  - public/maps/crossfire/map.json
  - public/maps/training-yard/map.json
  - server/events.ts
  - src/styles.css
  - server/gameLoop.ts
  - server/realtime.ts
  - server/lobby.ts
tests:
  - src/game/__tests__/mapPackageSchema.test.ts
  - src/game/__tests__/mapVoting.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - src/realtime/__tests__/events.test.ts
  - server/__tests__/lobbyStaging.test.ts
  - server/__tests__/realtimeServer.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - src/realtime/__tests__/lobbyClient.test.ts
  - src/game/__tests__/render.test.ts
  - server/__tests__/roomGameLoop.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/game/__tests__/matchFlow.test.ts
-->

---
### Requirement: Map Package Verification

The project SHALL verify map package loading through automated tests, build checks, and served-browser smoke checks. Verification MUST cover starter package parity, schema validation, invalid package rejection, local practice map choice rendering, lobby Create Room map choices, server setup normalization, map vote eligible maps, and match-ended endingMapId preservation.

#### Scenario: Automated tests verify map package contracts

- **WHEN** npm test runs
- **THEN** tests validate catalog parsing and package schema validation
- **THEN** tests verify starter packages preserve the four existing map ids
- **THEN** tests verify invalid package data is rejected or excluded according to validation rules
- **THEN** tests verify valid additional package maps appear in registry outputs

#### Scenario: Build verifies shared loader contracts

- **WHEN** npm run build runs
- **THEN** TypeScript validates shared map package types and registry consumers
- **THEN** Vite builds frontend assets with package-backed map references
- **THEN** server TypeScript build validates server catalog loading and setup normalization

#### Scenario: Served browser verifies package-backed map surfaces

- **WHEN** the built app is served through the realtime server
- **THEN** local practice setup shows package-backed map choices
- **THEN** multiplayer lobby Create Room shows package-backed starting map choices
- **THEN** room list and staging surfaces display server-accepted map identities

<!-- @trace
source: add-map-package-loader
updated: 2026-06-13
code:
  - src/game/types.ts
  - public/maps/catalog.json
  - server/matchRecords.ts
  - src/game/maps.ts
  - src/RecentMatchRecordsPanel.tsx
  - server/rooms.ts
  - src/App.tsx
  - public/maps/desert-base/map.json
  - src/game/mapPackageSchema.ts
  - public/maps/fortress-grid/map.json
  - public/maps/split-field/map.json
  - src/realtime/lobbyClient.ts
  - src/realtime/events.ts
  - src/realtime/roomClient.ts
  - src/game/render.ts
  - public/maps/crossfire/map.json
  - public/maps/training-yard/map.json
  - server/events.ts
  - src/styles.css
  - server/gameLoop.ts
  - server/realtime.ts
  - server/lobby.ts
tests:
  - src/game/__tests__/mapPackageSchema.test.ts
  - src/game/__tests__/mapVoting.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - src/realtime/__tests__/events.test.ts
  - server/__tests__/lobbyStaging.test.ts
  - server/__tests__/realtimeServer.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - src/realtime/__tests__/lobbyClient.test.ts
  - src/game/__tests__/render.test.ts
  - server/__tests__/roomGameLoop.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/game/__tests__/matchFlow.test.ts
-->