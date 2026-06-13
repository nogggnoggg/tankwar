## MODIFIED Requirements

### Requirement: Four-Map Catalog Supports Variable-Player Gameplay

The multiplayer game SHALL preserve training-yard, crossfire, fortress-grid, and split-field as required starter map packages for variable-player gameplay. Every playable map package exposed to gameplay MUST define serializable p1 through p6 spawn definitions and obstacle definitions. Capacity 4, capacity 5, and capacity 6 room gameplay MUST be able to start on any validated package map without missing tanks, missing scores, missing inputs, or missing spawn positions. Valid additional package maps MUST be able to extend the catalog without requiring a hard-coded MapId union update.

#### Scenario: Map package catalog contains required starter maps

- **WHEN** the validated map package catalog is loaded
- **THEN** the starter map ids include training-yard, crossfire, fortress-grid, and split-field
- **THEN** every starter map has a display name and difficulty
- **THEN** every starter map has serializable arena, spawn, and obstacle data
- **THEN** no invalid package map id appears in the validated supported map ids

#### Scenario: Additional valid package map extends catalog

- **WHEN** the validated map package catalog includes desert-base
- **THEN** supported map ids include desert-base
- **THEN** desert-base has a display name and difficulty
- **THEN** desert-base has serializable arena, spawn, and obstacle data
- **THEN** variable-player gameplay treats desert-base as a playable map

#### Scenario: Every playable map supports six player spawns

- **WHEN** a capacity 6 room starts gameplay on each validated map package
- **THEN** p1, p2, p3, p4, p5, and p6 each receive a tank spawn position and rotation
- **THEN** no spawned tank overlaps a missing spawn definition
- **THEN** the broadcast GameState contains six tank records and six score records

#### Scenario: Partial-capacity gameplay starts on package maps

- **WHEN** room Alpha has capacity 4 and starts gameplay with current participants Alice and Bob
- **WHEN** Alpha setup selectedStartingMapId is split-field
- **THEN** the initial active player ids are p1 and p2
- **THEN** the initial GameState currentMapId is split-field
- **THEN** p3 and p4 remain available for later pending-player promotion
- **THEN** no p5 or p6 tank, score, input, ready voter, or map voter exists before a later capacity change, which is outside current room rules

#### Scenario: Local practice uses package-backed map choices without multiplayer roles

- **WHEN** the user opens Local Practice setup
- **THEN** the starting map choices include training-yard, crossfire, fortress-grid, and split-field
- **THEN** the starting map choices include any valid additional package map accepted by the local catalog
- **WHEN** the user starts Local Practice on fortress-grid
- **THEN** the local GameState uses p1 and p2 only
- **THEN** no multiplayer pending-player or spectator role is required for local practice

#### Scenario: Match result keeps selected ending map id

- **WHEN** a multiplayer match ends on split-field
- **THEN** server:match-ended contains endingMapId split-field
- **THEN** finalScores and participants remain derived from the current active roster
- **THEN** the package-backed map catalog does not change ranked participant placement rules
