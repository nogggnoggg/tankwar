## 1. Map Package Data And Registry

- [x] 1.1 Deliver Use Static Map Packages Before Runtime User Uploads and Static Map Package Layout by creating public/maps/catalog.json plus starter package manifests for training-yard, crossfire, fortress-grid, and split-field; verify with npm test covering starter package ids and package manifest fields.
- [x] 1.2 Deliver Keep Visual Assets Separate From Gameplay Collision Data and Map Package Validation by adding schema normalization that accepts gameplay JSON, resolves visual asset references as metadata, and rejects invalid arena, obstacle, or p1-p6 spawn data; verify with npm test for valid package, missing p6 spawn, zero-size obstacle, duplicate map id, and invalid default map cases.
- [x] 1.3 Deliver Centralize Validation In A Shared Map Registry and Shared Map Registry Contract by exposing ordered map metadata, supported map ids, default map id, getMapById, isSupportedMapId, and clone-safe definitions from one registry API; verify with npm test that mutating a returned map does not mutate later getMapById results.
- [x] 1.4 Deliver Preserve Starter Map Behavior While Removing Hard-Coded MapId Growth by replacing hard-coded MapId literal growth with runtime validation while keeping starter map constants for tests; verify with npm test that a valid desert-base fixture is accepted without adding desert-base to a literal union.

## 2. Catalog Consumers

- [x] [P] 2.1 Deliver Catalog Consumers Use Accepted Maps for Local Practice by rendering starting map choices from the validated registry and preserving p1/p2-only local gameplay on starter and fixture package maps; verify with src/game and React tests for local practice choices and startConfiguredMatch behavior.
- [x] [P] 2.2 Deliver Lobby Room Starting Map Selection by deriving Create Room options, room summaries, and staging map labels from validated package metadata while showing the server-accepted selectedStartingMapId; verify with lobby client and lobby staging tests for fortress-grid, desert-base fixture, and unknown-map fallback.
- [x] [P] 2.3 Deliver Serve One Accepted Catalog To Lobby And Room Gameplay by making server setup normalization authoritative for selectedStartingMapId and availableMapIds; verify with server room tests that unknown-map falls back to the validated default and no invalid id reaches room payloads.
- [x] 2.4 Deliver Room Map Selection Uses Expanded Catalog by creating room GameState and mapVote.eligibleMapIds from the accepted package catalog, including valid additional package maps; verify with room game loop tests for first-cycle desert-base startup, completed map-cycle vote choices, invalid vote rejection, and selected next map cycle.
- [x] 2.5 Deliver Four-Map Catalog Supports Variable-Player Gameplay by preserving training-yard, crossfire, fortress-grid, and split-field as required starter packages and allowing validated package maps to start capacity 4, 5, and 6 gameplay; verify with variable-player tests for p1-p6 spawns, partial-capacity starts, and endingMapId preservation.

## 3. Rendering And Assets

- [x] 3.1 Render package-backed visual metadata without coupling collision to image pixels by drawing optional background assets when present and falling back to the current procedural arena when absent; verify with render tests and a served-browser smoke check that the canvas is nonblank and obstacles still match gameplay data.
- [x] 3.2 Preserve existing map-cycle and match-result behavior while package maps are active by keeping roundsPerMap, mapCycle, scores, New Session consensus, and ranked match-ended payload semantics unchanged; verify with existing matchFlow, roomGameLoop, and variablePlayerRoomsSpectators tests.

## 4. Roadmap And Verification

- [x] 4.1 Deliver Roadmap Records Phase 5.6 Map Package Loader by ensuring the roadmap delta inserts add-map-package-loader between Phase 5.5 and Phase 6 and lists map-package-loader as required current context for Phase 6 and Phase 7; verify with spectra validate add-map-package-loader and review of openspec/changes/add-map-package-loader/specs/tank-game-roadmap/spec.md.
- [x] 4.2 Deliver Map Package Verification by adding automated coverage for schema validation, registry outputs, local UI choices, lobby setup, room setup, map vote, variable-player starts, and endingMapId; verify with npm test.
- [x] 4.3 Verify build and handoff by running npm run build, spectra analyze add-map-package-loader --json, and spectra validate add-map-package-loader; completion requires no Critical or Warning analyzer findings and a successful validation result.
