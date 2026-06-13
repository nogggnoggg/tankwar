## ADDED Requirements

### Requirement: Roadmap Records Phase 5.5 Multiplayer Map Selection Enhancement

The roadmap SHALL record add-multiplayer-map-selection-new-maps as a Phase 5.5 enhancement between completed Phase 5 multiplayer gameplay and planned Phase 6 match records. The recorded Phase 5.5 behavior MUST state that the local map catalog contains exactly four playable maps, Create Room exposes starting map selection for multiplayer rooms, room list and staging surfaces display the server-accepted starting map, and multiplayer map-vote still occurs only after a completed map cycle.

#### Scenario: Roadmap inserts Phase 5.5 before match records

- **WHEN** add-multiplayer-map-selection-new-maps is completed and archived
- **THEN** the roadmap table records Phase 5.5 after add-variable-player-rooms-spectators
- **THEN** the roadmap table keeps add-match-records after Phase 5.5
- **THEN** the Phase 6 handoff identifies the expanded four-map catalog and multiplayer map selection contract as completed prerequisites

#### Scenario: Roadmap records four-map catalog contract

- **WHEN** later agents read the Current Phase 5 or Phase 5.5 summary
- **THEN** the summary identifies training-yard, crossfire, fortress-grid, and split-field as the supported playable local maps
- **THEN** the summary states that every supported map provides p1 through p6 spawn definitions
- **THEN** the summary states that Phase 6 match records still persist endingMapId from the server match-ended payload

#### Scenario: Roadmap records map-cycle selection boundary

- **WHEN** later agents read the roadmap before creating Phase 6 or deployment changes
- **THEN** the roadmap states that Create Room selects the first map cycle starting map
- **THEN** the roadmap states that gameplay map selection uses map-vote only after the configured roundsPerMap map cycle completes
- **THEN** the roadmap does not describe per-round map selection as current behavior

##### Example: Phase 5.5 ordering

| Order | Proposal Group | Status | Handoff |
| ----- | -------------- | ------ | ------- |
| 5 | add-variable-player-rooms-spectators | completed | 4-6 player gameplay and spectator contracts |
| 5.5 | add-multiplayer-map-selection-new-maps | completed after archive | four-map catalog, Create Room starting map selection, map-cycle map-vote |
| 6 | add-match-records | planned | persist ranked multiplayer results including endingMapId |
