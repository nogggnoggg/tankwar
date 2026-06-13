## ADDED Requirements

### Requirement: Multiplayer Map Selection Realtime Payloads

The realtime server and browser clients SHALL share JSON-compatible payload fields for multiplayer map selection. ClientSetupSnapshot MUST continue to carry roundsPerMap, selectedStartingMapId, and availableMapIds. LobbyRoomSummaryPayload and ServerRoomStagingStatePayload MUST expose the server-accepted selectedStartingMapId for each lobby-created room. Room gameplay payloads MUST keep selected map ids and available map ids serializable as MapId values.

#### Scenario: Shared payloads expose selected starting map

- **WHEN** server and browser code reference multiplayer lobby room payloads
- **THEN** ClientCreateRoomPayload contains setup.selectedStartingMapId
- **THEN** LobbyRoomSummaryPayload identifies selectedStartingMapId
- **THEN** ServerRoomStagingStatePayload identifies selectedStartingMapId
- **THEN** ServerRoomJoinedPayload identifies setup.selectedStartingMapId and setup.availableMapIds

#### Scenario: Payloads carry the four-map catalog as ids

- **WHEN** a room is created with a supported setup snapshot
- **THEN** the setup payload availableMapIds contains training-yard, crossfire, fortress-grid, and split-field
- **THEN** each availableMapIds entry is a serializable map id string
- **THEN** lobby and room payloads do not include Canvas objects, DOM objects, functions, class instances, Map objects, or Set objects

#### Scenario: Browser derives display metadata from map ids

- **WHEN** a browser receives selectedStartingMapId fortress-grid in lobby or staging payloads
- **THEN** the browser resolves the display name and difficulty from the local map catalog
- **THEN** the browser displays the same map identity on room list and staging surfaces
- **THEN** the server payload remains independent from presentation-only React state

##### Example: required map-selection payload fields

| Payload | Required map fields |
| ------- | ------------------- |
| ClientSetupSnapshot | selectedStartingMapId, availableMapIds |
| ClientCreateRoomPayload | setup.selectedStartingMapId, setup.availableMapIds |
| LobbyRoomSummaryPayload | selectedStartingMapId |
| ServerRoomStagingStatePayload | selectedStartingMapId |
| ServerRoomJoinedPayload | setup.selectedStartingMapId, setup.availableMapIds |
| ServerMatchEndedPayload | endingMapId |
