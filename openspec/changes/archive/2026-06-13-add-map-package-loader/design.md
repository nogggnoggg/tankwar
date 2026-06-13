## Context

TankWar currently defines playable maps in src/game/maps.ts through LOCAL_MAPS. MapId is a fixed literal union, and local practice, lobby Create Room, room setup normalization, server-authoritative GameState creation, and map voting all depend on that TypeScript catalog. Phase 5.5 connected the four-map catalog to multiplayer starting-map selection, but new maps still require source-code edits.

This change establishes a durable static map package format and one validated map registry before Phase 6 match records and Phase 7 deployment depend on map ids and asset paths.

## Goals / Non-Goals

**Goals:**

- Define public/maps/catalog.json and public/maps/<map-id>/map.json as the static map package layout.
- Preserve training-yard, crossfire, fortress-grid, and split-field as starter map packages with unchanged gameplay behavior.
- Add shared map package schema validation for map id, arena, p1-p6 spawns, obstacles, asset references, and default fallback.
- Make local practice, lobby Create Room, staging room summaries, server room setup, and map-vote eligible maps use the same validated catalog.
- Update the roadmap so add-map-package-loader is Phase 5.6, before add-match-records.

**Non-Goals:**

- No user map upload, online sharing, marketplace, review workflow, or persistent map database.
- No full map editor.
- No image-pixel-derived collision.
- No gameplay rule changes outside map loading and map catalog selection.
- No remote CDN or runtime hot reload requirement.

## Decisions

### Use Static Map Packages Before Runtime User Uploads

Use a static package layout: public/maps/catalog.json lists ordered map packages, and each package directory contains map.json plus optional assets such as background.png and preview.png. This fits the current Vite and Express deployment model.

Rejected alternative: server-side directory scanning or user uploads. Those require file security, persistence, versioning, moderation, and synchronization that are outside this pre-match-records architecture change.

### Centralize Validation In A Shared Map Registry

Add a shared registry/loader boundary that exposes validated map metadata, ordered map ids, default map id, getMapById(mapId), isSupportedMapId(mapId), and clone-safe map definitions. App, game state creation, and server setup normalization must consume the registry instead of parsing raw JSON separately.

Rejected alternative: each layer reads map JSON independently. That would let client and server disagree on unsupported maps, asset paths, spawn validity, and fallback behavior.

### Preserve Starter Map Behavior While Removing Hard-Coded MapId Growth

Keep the four existing map ids as required starter package ids, but stop making the MapId type a hard-coded list that must grow for every new valid package. Use runtime validation and starter map constants where tests need known ids.

Rejected alternative: continue extending the MapId literal union. That keeps compile-time checks for a small catalog, but it conflicts with folder-based map extension.

### Keep Visual Assets Separate From Gameplay Collision Data

Visual files such as background.png, preview.png, and tileset images are display assets only. Arena size, spawns, blocking obstacles, and optional gameplay zones remain JSON data. The first implementation can normalize obstacle rectangles compatible with the current collision system.

Rejected alternative: derive collision from image pixels. That couples rendering to gameplay and makes validation and automated tests much harder.

### Serve One Accepted Catalog To Lobby And Room Gameplay

The server catalog is authoritative for multiplayer setup. Clients can request selectedStartingMapId, but server normalization must reject unsupported ids, fall back to the default map, and broadcast only accepted map ids in lobby, staging, GameState.availableMapIds, and mapVote.eligibleMapIds.

Rejected alternative: trust client-provided availableMapIds. That would let stale or malicious clients control map vote choices.

## Implementation Contract

Behavior:

- Local Practice setup displays maps from the validated map registry, including at least training-yard, crossfire, fortress-grid, and split-field.
- Create Room displays starting map choices from the validated registry; lobby and staging surfaces show the server-accepted selectedStartingMapId.
- Starting gameplay creates GameState from the accepted map package definition: arena, p1-p6 spawns, obstacles, currentMapId, and availableMapIds.
- Map vote choices after a completed map cycle come from the accepted room GameState.availableMapIds.
- A valid additional static map package appears in local setup, Create Room, room summaries, staging, and map vote without changing a hard-coded MapId literal union.
- Invalid non-default packages are excluded and do not crash local practice or server startup.

Interface / data shape:

- public/maps/catalog.json contains version, defaultMapId, and ordered map package entries with mapId and manifest path.
- public/maps/<map-id>/map.json contains mapId, name, difficulty, arena, spawns p1 through p6, obstacles, optional assets.background, optional assets.preview, and optional extension references such as collision, decorations, zones, and audio.
- Registry APIs expose validated map metadata list, map ids, default map id, getMapById(mapId), isSupportedMapId(mapId), and clone-safe map definitions.
- Server normalization treats the registry as authoritative for selectedStartingMapId and availableMapIds.

Failure modes:

- Missing catalog, missing default map package, invalid defaultMapId, or a catalog with zero valid maps is a startup or build validation failure for served multiplayer mode.
- A single invalid non-default package is skipped with deterministic validation diagnostics available to tests or server logs.
- Unsupported selectedStartingMapId falls back to the validated default map id.
- Missing optional visual assets do not invalidate gameplay when map.json has valid gameplay data.
- Invalid gameplay data, including missing p1-p6 spawns or malformed obstacle rectangles, invalidates that map package.

Acceptance criteria:

- npm test verifies package schema validation, starter package parity, invalid package rejection, local practice map choices, lobby create-room map choices, server setup normalization, map vote eligible maps, and match-ended endingMapId preservation.
- npm run build verifies shared TypeScript contracts, Vite asset handling, and server TypeScript build.
- A served-browser smoke check verifies local practice and multiplayer lobby surfaces show package-backed map names without overlapping UI.
- spectra validate add-map-package-loader passes before apply.

Scope boundaries:

- In scope: static packaged maps, loader/registry, starter map migration, UI/catalog consumers, server setup normalization, tests, roadmap/spec updates.
- Out of scope: map editor, user upload, database persistence, remote asset hosting, Tiled or LDtk importers, image-derived collision, and unrelated gameplay rule changes.

## Risks / Trade-offs

- [Risk] Browser and Node loaders diverge because browser uses fetch while server can read files directly. -> Mitigation: keep schema normalization pure and shared; only file access adapters differ.
- [Risk] Async catalog loading conflicts with current synchronous GameState creation. -> Mitigation: load catalog before playable setup renders and before server accepts rooms; gameplay consumers use already-loaded registry data.
- [Risk] Static public assets are not available in test environment. -> Mitigation: tests use fixture package data and the same schema validator instead of relying only on public paths.
- [Risk] Removing the literal MapId union weakens compile-time checking. -> Mitigation: replace it with runtime validation plus starter map constants for tests that need known ids.
- [Risk] Existing exact-four-map specs conflict with extensibility. -> Mitigation: update current specs to distinguish required starter maps from additional valid package maps.
