## ADDED Requirements

### Requirement: Four-Map Catalog Supports Variable-Player Gameplay

The multiplayer game SHALL support exactly four playable local maps for Phase 5.5: training-yard, crossfire, fortress-grid, and split-field. Every playable map MUST define serializable p1 through p6 spawn definitions and obstacle definitions. Capacity 4, capacity 5, and capacity 6 room gameplay MUST be able to start on any supported map without missing tanks, missing scores, missing inputs, or missing spawn positions.

#### Scenario: Map catalog contains four playable maps

- **WHEN** the local map catalog is loaded
- **THEN** the supported map ids are training-yard, crossfire, fortress-grid, and split-field
- **THEN** every supported map has a display name and difficulty
- **THEN** every supported map has serializable arena, spawn, and obstacle data
- **THEN** no unsupported map id appears in LOCAL_MAP_IDS

#### Scenario: Every map supports six player spawns

- **WHEN** a capacity 6 room starts gameplay on each supported map
- **THEN** p1, p2, p3, p4, p5, and p6 each receive a tank spawn position and rotation
- **THEN** no spawned tank overlaps a missing spawn definition
- **THEN** the broadcast GameState contains six tank records and six score records

#### Scenario: Partial-capacity gameplay starts on new maps

- **WHEN** room Alpha has capacity 4 and starts gameplay with current participants Alice and Bob
- **WHEN** Alpha setup selectedStartingMapId is split-field
- **THEN** the initial active player ids are p1 and p2
- **THEN** the initial GameState currentMapId is split-field
- **THEN** p3 and p4 remain available for later pending-player promotion
- **THEN** no p5 or p6 tank, score, input, ready voter, or map voter exists before a later capacity change, which is outside current room rules

#### Scenario: Local practice uses expanded map choices without multiplayer roles

- **WHEN** the user opens Local Practice setup
- **THEN** the starting map choices include training-yard, crossfire, fortress-grid, and split-field
- **WHEN** the user starts Local Practice on fortress-grid
- **THEN** the local GameState uses p1 and p2 only
- **THEN** no multiplayer pending-player or spectator role is required for local practice

#### Scenario: Match result keeps selected ending map id

- **WHEN** a multiplayer match ends on split-field
- **THEN** server:match-ended contains endingMapId split-field
- **THEN** finalScores and participants remain derived from the current active roster
- **THEN** the expanded map catalog does not change ranked participant placement rules
