## ADDED Requirements

### Requirement: Room Map Selection Uses Expanded Catalog

The room game loop SHALL use the expanded four-map catalog for room setup normalization, first map-cycle startup, and post-map-cycle map voting. A room MUST start its first map cycle on the server-accepted selectedStartingMapId from setup. A room MUST enter map-vote only after the configured roundsPerMap map cycle is complete and a next map cycle is required. Map votes MUST be accepted only from current active players and MUST select from the room GameState availableMapIds.

#### Scenario: Selected starting map starts first room map cycle

- **WHEN** room Alpha starts gameplay from staging setup with selectedStartingMapId fortress-grid
- **THEN** the room game loop creates the initial GameState with currentMapId fortress-grid
- **THEN** round is 1
- **THEN** mapCycle is 1
- **THEN** availableMapIds contains training-yard, crossfire, fortress-grid, and split-field

#### Scenario: Non-final round does not enter map selection

- **WHEN** room Alpha has roundsPerMap 3 and finishes round 1 on split-field
- **THEN** Alpha enters round-over state
- **THEN** Alpha waits for current active players to ready for round 2 on split-field
- **THEN** Alpha does not enter map-vote before the configured map cycle is complete

#### Scenario: Completed map cycle exposes four map vote choices

- **WHEN** room Alpha completes round 3 of 3 and requires a next map cycle
- **THEN** Alpha enters map-vote state
- **THEN** Alpha mapVote eligibleMapIds contains training-yard, crossfire, fortress-grid, and split-field
- **THEN** required map voters are the current active player ids
- **THEN** pending players and spectators are excluded from required map voters

#### Scenario: Vote for new map starts next map cycle

- **WHEN** room Alpha is in map-vote state with active players p1, p2, and p3
- **WHEN** p1 votes fortress-grid, p2 votes fortress-grid, and p3 votes split-field
- **THEN** the server resolves fortress-grid as the selected map
- **THEN** Alpha starts the next map cycle with currentMapId fortress-grid
- **THEN** round resets to 1 and mapCycle increments by 1
- **THEN** cumulative scores remain preserved

#### Scenario: Invalid map vote does not complete voting

- **WHEN** room Alpha is in map-vote state
- **WHEN** p1 votes unknown-map
- **THEN** the server ignores or rejects the invalid vote without selecting a map
- **THEN** Alpha remains in map-vote until every current active player has a valid eligible map vote
- **THEN** GameState.currentMapId remains unchanged until a valid vote resolution starts the next map cycle

##### Example: map-vote resolution with four maps

| Required voters | Votes | Expected result |
| ---------------- | ----- | --------------- |
| p1,p2,p3 | p1=fortress-grid, p2=fortress-grid, p3=split-field | fortress-grid |
| p1,p2 | p1=split-field | pending |
| p1,p2 | p1=unknown-map, p2=training-yard | pending |
| p1,p2 | p1=crossfire, p2=split-field with tie-breaker split-field | split-field |
