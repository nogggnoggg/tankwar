## MODIFIED Requirements

### Requirement: Room Event Contracts

The room game loop SHALL define shared serializable TypeScript event names and payload contracts for multiplayer room membership, pending-player role assignment, spectator role assignment, room state broadcast, player input, map voting, ready transitions, New Session consensus, room errors, and ranked multiplayer match completion. Payloads MUST contain only JSON-compatible primitives, arrays, and plain objects. These events SHALL extend the Phase 2 realtime event contract without removing client:hello, server:welcome, server:client-count, client:test-message, or server:test-message.

#### Scenario: Shared room event names are defined

- **WHEN** server and browser room code reference room events
- **THEN** both sides use shared event names for client:join-room, server:room-joined, server:room-state, client:player-input, client:room-ready, client:map-vote, client:new-session-request, client:new-session-agree, server:match-ended, and server:room-error
- **THEN** neither side duplicates hard-coded room event strings outside the shared contract module

#### Scenario: Room payloads are serializable

- **WHEN** a room payload is copied or serialized
- **THEN** the payload contains only JSON-compatible primitives, arrays, and plain objects
- **THEN** the payload contains no DOM, Canvas, React, Socket.IO socket instance, timer handle, function, class instance, Map object, or Set object

#### Scenario: Room joined payload identifies player authority

- **WHEN** the server emits server:room-joined
- **THEN** the payload role is player, pending-player, or spectator
- **THEN** a player role includes a non-null playerId and no reservedPlayerId
- **THEN** a pending-player role includes playerId null and a reservedPlayerId
- **THEN** a spectator role includes playerId null and no reservedPlayerId

#### Scenario: Room state payload exposes pending players separately

- **WHEN** the server emits server:room-state for a room with active players, pending players, and spectators
- **THEN** the payload includes players for active player slots
- **THEN** the payload includes pendingPlayers for next-round reservations
- **THEN** the payload includes spectators for pure spectators
- **THEN** pending players are not duplicated in players or spectators

#### Scenario: Room state payload exposes New Session consensus

- **WHEN** the server emits server:room-state for a room with no active New Session request
- **THEN** the payload includes newSessionRequest null
- **WHEN** the server emits server:room-state for a room with an active New Session request
- **THEN** the payload includes newSessionRequest with requester identity, required active player ids, agreed active player ids, and request time

##### Example: core room payload fields

| Payload | Required fields |
| ------- | --------------- |
| ClientJoinRoomPayload | roomId, setup |
| ServerRoomJoinedPayload | roomId, clientId, role, playerId, optional reservedPlayerId, roomStatus, setup |
| ServerRoomStatePayload | roomId, roomStatus, players, pendingPlayers, spectators, tick, serverTime, gameState, readyPlayerIds, newSessionRequest |
| RoomPendingPlayerSnapshot | clientId, displayName, connected, reservedPlayerId, joinedAt |
| RoomNewSessionRequestSnapshot | requestedByPlayerId, requestedByClientId, requestedAt, requiredPlayerIds, agreedPlayerIds |
| ClientPlayerInputPayload | roomId, input, sequence, sentAt |
| ClientRoomReadyPayload | roomId |
| ClientMapVotePayload | roomId, mapId |
| ClientNewSessionRequestPayload | roomId |
| ClientNewSessionAgreePayload | roomId |
| ServerMatchEndedPayload | roomId, winnerPlayerId, winnerClientId, participants, finalScores, startedAt, endedAt, durationMs, roundsPerMap, endingMapId, mapCycle |
| ServerRoomErrorPayload | code, message, optional roomId |

## ADDED Requirements

### Requirement: Room New Session Active-Player Consensus

The room game loop SHALL keep multiplayer New Session changes under server authority. In room mode, an active player requesting New Session MUST create a room-level consensus request instead of leaving the room, disconnecting the room socket, switching to local-only play, or locally resetting GameState. The requester MUST count as agreed. The required agreement set MUST be the active player ids in the room at request time. The server MUST restart the same room session only after every required active player has agreed. Pending players and spectators MUST NOT count toward the agreement set and MUST NOT mutate New Session consensus, authoritative GameState, ready state, map votes, scores, or match result.

#### Scenario: Single active player request does not restart the room

- **WHEN** room Alpha is playing with active player ids p1 and p2
- **WHEN** p1 emits client:new-session-request for Alpha
- **THEN** Alpha remains the same room
- **THEN** p1 remains connected as active player p1
- **THEN** p2 remains connected as active player p2
- **THEN** Alpha authoritative GameState, scores, ready state, map votes, and match result remain unchanged
- **THEN** Alpha server:room-state includes a newSessionRequest with requiredPlayerIds p1 and p2
- **THEN** newSessionRequest agreedPlayerIds contains p1 and does not contain p2

#### Scenario: All required active players restart the same room

- **WHEN** room Alpha has an active New Session request with requiredPlayerIds p1 and p2
- **WHEN** p2 emits client:new-session-agree for Alpha
- **THEN** the server restarts Alpha with a new authoritative GameState using Alpha's accepted setup snapshot
- **THEN** Alpha keeps the same room id, capacity, active player clients, spectators, and setup snapshot
- **THEN** Alpha scores reset for the restarted session
- **THEN** Alpha readyPlayerIds, map votes, latest inputs, match-ended payload, and newSessionRequest are cleared
- **THEN** every connected active player, pending player, and spectator in Alpha receives the same restarted server:room-state

#### Scenario: Three active players all agree before restart

- **WHEN** room Alpha is playing with active player ids p1, p2, and p3
- **WHEN** p1 emits client:new-session-request for Alpha
- **WHEN** p2 emits client:new-session-agree for Alpha
- **THEN** Alpha does not restart yet
- **WHEN** p3 emits client:new-session-agree for Alpha
- **THEN** the server restarts Alpha with p1, p2, and p3 as active players

#### Scenario: Pending reservations promote when consensus restarts a session

- **WHEN** room Alpha is playing with active player ids p1 and p2
- **WHEN** Carol is pending-player with reservedPlayerId p3
- **WHEN** Alpha has a New Session request with requiredPlayerIds p1 and p2
- **WHEN** p1 and p2 have both agreed
- **THEN** the server restarts Alpha with active player ids p1, p2, and p3
- **THEN** Carol becomes active player p3 without sending Ready, Map Vote, New Session request, or New Session agree
- **THEN** p3 starts the restarted session with score 0

#### Scenario: Pending player and spectator cannot affect consensus

- **WHEN** room Alpha is playing with active player ids p1 and p2
- **WHEN** Carol is pending-player with reservedPlayerId p3
- **WHEN** Eve is spectator
- **WHEN** Carol or Eve emits client:new-session-request or client:new-session-agree for Alpha
- **THEN** Alpha authoritative GameState, scores, ready state, map votes, match result, and newSessionRequest remain unchanged
- **THEN** Carol remains pending-player
- **THEN** Eve remains spectator

#### Scenario: Browser room mode stays in room while consensus is pending

- **WHEN** Alice is active player p1 in room Alpha
- **WHEN** Alice clicks New Session while Alpha has no active New Session request
- **THEN** Alice's browser sends client:new-session-request
- **THEN** Alice's browser remains in room mode for Alpha
- **THEN** Alice's browser does not call local-only New Session reset
- **THEN** Alice's browser displays the pending New Session request and Alice's agreed state
- **WHEN** Bob is required active player p2 and has not agreed
- **THEN** Bob's browser displays an Agree action for the pending New Session request

#### Scenario: Local Practice New Session remains local-only

- **WHEN** the browser is in Local Practice and not joined to a room
- **WHEN** the player clicks New Session
- **THEN** the browser immediately resets the local session
- **THEN** no client:new-session-request or client:new-session-agree room event is emitted
