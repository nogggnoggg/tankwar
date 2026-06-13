## ADDED Requirements

### Requirement: Match Records Realtime Event Contracts

The realtime server and browser clients SHALL share serializable event names and payload contracts for recent match record reads. Match record events MUST extend the existing realtime contract without removing or changing lobby, room, diagnostic, or `server:match-ended` events.

#### Scenario: Shared match record event names are defined

- **WHEN** server and browser code reference match record events
- **THEN** both sides use shared event names for `client:match-records-request` and `server:match-records-state`
- **THEN** neither side duplicates hard-coded match record event strings outside the shared contract module

#### Scenario: Match records request payload is serializable

- **WHEN** a browser emits `client:match-records-request`
- **THEN** the payload contains only an optional numeric limit
- **THEN** the payload contains no room socket, lobby socket, DOM object, Canvas object, function, class instance, Map object, or Set object

#### Scenario: Match records state payload is serializable

- **WHEN** the server emits `server:match-records-state`
- **THEN** the payload contains records and generatedAt
- **THEN** every record contains recordId, roomId, winnerPlayerId, winnerClientId, participants, startedAt, endedAt, durationMs, finalScores, roundsPerMap, endingMapId, mapCycle, and createdAt
- **THEN** the payload contains only JSON-compatible primitives, arrays, and plain objects

##### Example: match record realtime payload fields

| Payload | Required fields |
| ------- | --------------- |
| ClientMatchRecordsRequestPayload | optional limit |
| ServerMatchRecordsStatePayload | records, generatedAt |
| MatchRecordPayload | recordId, roomId, winnerPlayerId, winnerClientId, participants, startedAt, endedAt, durationMs, finalScores, roundsPerMap, endingMapId, mapCycle, createdAt |

#### Scenario: Newly persisted records refresh connected lobby clients

- **WHEN** a multiplayer room match is persisted as a new match record
- **THEN** connected lobby clients receive `server:match-records-state` with the newest default-limit records
- **THEN** diagnostic `server:client-count` remains unrelated to completed match count
- **THEN** lobby room counts and active player counts remain derived from lobby and room state rather than match record state
