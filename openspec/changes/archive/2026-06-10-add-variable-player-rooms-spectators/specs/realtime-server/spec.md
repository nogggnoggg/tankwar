## ADDED Requirements

### Requirement: Multiplayer Room Realtime Payloads

The realtime server and browser client SHALL extend shared room payloads for Phase 5 multiplayer gameplay, spectator roles, and ranked match results. Payloads MUST remain JSON-compatible and MUST continue to use shared event names from the realtime contract module. The diagnostic server:client-count event MUST remain a Socket.IO socket count and MUST NOT be interpreted as active players, spectators, room participants, or match records.

#### Scenario: Shared multiplayer payload fields are defined

- **WHEN** server and browser code reference Phase 5 room payloads
- **THEN** ServerRoomJoinedPayload identifies roomId, clientId, role, playerId, roomStatus, and setup
- **THEN** role is player for assigned player slots and spectator for late join spectators
- **THEN** playerId is a player id for player role and null for spectator role
- **THEN** ServerRoomStatePayload identifies roomId, roomStatus, players, spectators, tick, serverTime, gameState, and readyPlayerIds
- **THEN** ServerMatchEndedPayload identifies roomId, winnerPlayerId, winnerClientId, participants, finalScores, startedAt, endedAt, durationMs, roundsPerMap, endingMapId, and mapCycle

##### Example: core multiplayer payload fields

| Payload | Required fields |
| ------- | --------------- |
| ServerRoomJoinedPayload | roomId, clientId, role, playerId, roomStatus, setup |
| RoomPlayerSnapshot | playerId, clientId, displayName, connected, roundStatus |
| RoomSpectatorSnapshot | clientId, displayName |
| ServerRoomStatePayload | roomId, roomStatus, players, spectators, tick, serverTime, gameState, readyPlayerIds |
| MatchParticipantResult | playerId, clientId, displayName, finalScore, placement |
| ServerMatchEndedPayload | roomId, winnerPlayerId, winnerClientId, participants, finalScores, startedAt, endedAt, durationMs, roundsPerMap, endingMapId, mapCycle |

#### Scenario: Payloads remain serializable

- **WHEN** a Phase 5 multiplayer payload is copied or serialized
- **THEN** the payload contains only JSON-compatible primitives, arrays, and plain objects
- **THEN** the payload contains no DOM, Canvas, React, Socket.IO socket instance, timer handle, function, class instance, or Map or Set object

#### Scenario: Socket count stays diagnostic

- **WHEN** active player and spectator counts are shown in lobby or room UI
- **THEN** those counts are derived from lobby, room, player, and spectator payloads
- **THEN** server:client-count remains diagnostic Socket.IO socket-count data only
- **THEN** server:client-count is not used as the authoritative count of active players, spectators, room participants, or completed matches

---
### Requirement: Lobby Realtime State Includes In-Progress Rooms

The lobby realtime state SHALL expose in-progress gameplay rooms that accept late join spectators. A room summary MUST distinguish waiting, ready-to-start, playing, ended, and abandoned room states where those states are visible to the lobby. Joining a playing room from the lobby MUST route the joining client to spectator mode instead of participant staging.

#### Scenario: Playing room is visible as spectatable

- **WHEN** room Alpha has started gameplay from a full capacity 4 staging room
- **THEN** lobby state includes Alpha with capacity 4, joinedCount 4, and status playing
- **THEN** the room summary identifies that the room accepts spectators
- **THEN** lobby player counts and room joined counts remain derived from lobby and room records rather than socket count

#### Scenario: Joining playing room becomes spectator

- **WHEN** Eve sees room Alpha in lobby state with status playing
- **WHEN** Eve chooses Join for Alpha
- **THEN** the server does not add Eve to the staging participant list
- **THEN** Eve receives room joined data with role spectator
- **THEN** Alpha capacity, joinedCount, readyClientIds, active player slots, and final score state remain unchanged by Eve joining

#### Scenario: Ended room stops accepting spectator joins

- **WHEN** room Alpha has status ended or abandoned
- **WHEN** Eve attempts to join Alpha from the lobby
- **THEN** the server rejects the join with an invalid-room-state or room-not-found lobby error
- **THEN** Eve remains in the lobby state

---
### Requirement: Browser Realtime Lifecycle Handles Room Roles

The browser realtime clients SHALL track whether the current room connection is an active player or spectator. Lifecycle cleanup MUST disconnect active lobby, staging, gameplay, and spectator sockets during supported page exit events while server-side Socket.IO disconnect handling remains the fallback for abrupt exits.

#### Scenario: Room client records player role

- **WHEN** the browser receives ServerRoomJoinedPayload with role player and playerId p3
- **THEN** room client state stores role player
- **THEN** room client state stores playerId p3
- **THEN** the browser can send PlayerInput for p3 while the room status accepts input

#### Scenario: Room client records spectator role

- **WHEN** the browser receives ServerRoomJoinedPayload with role spectator and playerId null
- **THEN** room client state stores role spectator
- **THEN** room client state keeps playerId null
- **THEN** the browser does not emit client:player-input, client:room-ready, or client:map-vote for that spectator connection

#### Scenario: Page exit disconnects spectator connection

- **WHEN** the browser has an active spectator room connection
- **WHEN** the browser dispatches pagehide or beforeunload
- **THEN** the frontend disconnects the spectator room socket where the browser delivers that event
- **THEN** repeated lifecycle events do not throw an uncaught runtime error
- **THEN** server-side disconnect cleanup remains the fallback for abrupt exits
