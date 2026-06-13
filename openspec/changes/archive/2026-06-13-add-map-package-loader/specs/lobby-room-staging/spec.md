## MODIFIED Requirements

### Requirement: Lobby Room Starting Map Selection

The lobby SHALL let the room hoster choose a starting map from the validated map package catalog when creating a room. A created lobby room MUST store a server-accepted selectedStartingMapId from that catalog. Lobby room summaries and room staging state MUST expose the accepted selectedStartingMapId and map metadata so lobby clients, joining clients, and staging participants render the same starting map before gameplay starts. The starter map packages training-yard, crossfire, fortress-grid, and split-field MUST remain available, and valid additional package maps MUST be eligible starting maps.

#### Scenario: Hoster creates room with selected starting map

- **WHEN** Alice creates room Alpha with capacity 4 and selectedStartingMapId fortress-grid
- **THEN** the server validates fortress-grid against the server map package catalog
- **THEN** the server creates a room staging record for Alpha
- **THEN** Alpha setup stores fortress-grid as the server-accepted selectedStartingMapId
- **THEN** Alpha setup stores availableMapIds from the validated map package catalog
- **THEN** Alice becomes the room hoster and first room participant

#### Scenario: Room list displays selected starting map

- **WHEN** lobby state includes room Alpha with selectedStartingMapId split-field
- **THEN** the room summary payload exposes selectedStartingMapId split-field
- **THEN** the lobby room row displays the Split Field map identity from validated map metadata before another client joins
- **THEN** the room row still displays room name, hoster display name, joined count, capacity, and status

#### Scenario: Staging screen displays selected starting map

- **WHEN** Bob joins room Alpha before gameplay starts
- **THEN** Bob receives room staging state for Alpha
- **THEN** the staging payload exposes the same selectedStartingMapId accepted when Alpha was created
- **THEN** Bob's staging screen displays the selected map identity from validated map metadata before Bob marks Ready

#### Scenario: Additional package map is selectable

- **WHEN** the validated map package catalog includes desert-base
- **WHEN** Alice creates room Alpha with selectedStartingMapId desert-base
- **THEN** Alpha setup stores desert-base as the server-accepted selectedStartingMapId
- **THEN** lobby room summaries and staging state expose desert-base
- **THEN** clients render Desert Base metadata from the validated map catalog

#### Scenario: Unsupported create-room map falls back to default

- **WHEN** a client sends client:create-room with selectedStartingMapId unknown-map
- **THEN** the lobby server does not broadcast unknown-map in room summary or staging state
- **THEN** the created room uses the validated default map id as selectedStartingMapId
- **THEN** availableMapIds contains only map ids from the validated map package catalog
- **THEN** no unsupported map id reaches the later room gameplay setup handoff

##### Example: create-room selected map outcomes

| Incoming selectedStartingMapId | Accepted selectedStartingMapId | Room is created |
| ----------------------------- | ------------------------------ | --------------- |
| training-yard | training-yard | yes |
| crossfire | crossfire | yes |
| fortress-grid | fortress-grid | yes |
| split-field | split-field | yes |
| desert-base when package is valid | desert-base | yes |
| unknown-map | validated default map id | yes |
