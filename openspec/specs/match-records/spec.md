# match-records Specification

## Purpose

TBD - created by archiving change 'add-match-records'. Update Purpose after archive.

## Requirements

### Requirement: Match Records Persist Completed Multiplayer Results

The server SHALL persist exactly one match record for each completed server-authoritative multiplayer room match. The persisted record MUST be derived from the same ranked `ServerMatchEndedPayload` emitted for that match and MUST contain only JSON-compatible primitives, arrays, and plain objects. Local Practice matches MUST NOT create match records.

#### Scenario: Completed multiplayer match creates one record

- **WHEN** room Alpha emits `server:match-ended` with winnerPlayerId p2
- **THEN** the match records store persists one record for Alpha
- **THEN** the record contains roomId, winnerPlayerId, winnerClientId, participants, finalScores, startedAt, endedAt, durationMs, roundsPerMap, endingMapId, mapCycle, createdAt, and recordId
- **THEN** participants remain ordered by placement and score according to the match-ended payload

##### Example: persisted record fields

| Source field | Record field | Example value |
| ------------ | ------------ | ------------- |
| roomId | roomId | alpha |
| winnerPlayerId | winnerPlayerId | p2 |
| winnerClientId | winnerClientId | socket-bob |
| participants[0].placement | participants[0].placement | 1 |
| finalScores.p2 | finalScores.p2 | 3 |
| roundsPerMap | roundsPerMap | 3 |
| endingMapId | endingMapId | split-field |
| mapCycle | mapCycle | 2 |

#### Scenario: Duplicate match completion is suppressed

- **WHEN** the server attempts to persist the same completed match twice
- **THEN** the records store keeps exactly one record with that recordId
- **THEN** the duplicate attempt does not change the existing record ordering
- **THEN** the server still keeps the original `server:match-ended` behavior for connected room clients

##### Example: deterministic record id inputs

| roomId | startedAt | endedAt | winnerPlayerId | mapCycle | Duplicate outcome |
| ------ | --------- | ------- | -------------- | -------- | ----------------- |
| alpha | 2026-06-13T10:00:00.000Z | 2026-06-13T10:03:00.000Z | p2 | 1 | one record |
| alpha | 2026-06-13T10:00:00.000Z | 2026-06-13T10:03:00.000Z | p2 | 1 | duplicate ignored |
| alpha | 2026-06-13T10:05:00.000Z | 2026-06-13T10:08:00.000Z | p1 | 1 | new record |

#### Scenario: Storage file uses schema version one

- **WHEN** the match records repository writes records to disk
- **THEN** the file contains a JSON object with schemaVersion 1
- **THEN** the file contains records as an array of match record payloads
- **THEN** no DOM object, Canvas object, Socket.IO socket, timer handle, function, class instance, Map object, or Set object appears in the file

#### Scenario: Missing storage file starts empty

- **WHEN** the configured match records file does not exist
- **THEN** the repository starts with zero records
- **THEN** the first successful record write creates the parent directory and records file
- **THEN** recent reads after that write return the persisted record

#### Scenario: Corrupt storage file fails loudly

- **WHEN** the configured match records file exists but does not contain a schemaVersion 1 object with a records array
- **THEN** repository initialization or loading fails with an explicit error
- **THEN** the repository does not silently erase the corrupt file
- **THEN** the server operator can correct or replace the file before trusting recent records


<!-- @trace
source: add-match-records
updated: 2026-06-13
code:
  - src/game/maps.ts
  - src/RecentMatchRecordsPanel.tsx
  - src/App.tsx
  - server/lobby.ts
  - server/matchRecords.ts
  - server/realtime.ts
  - src/game/types.ts
  - src/realtime/lobbyClient.ts
  - server/gameLoop.ts
  - server/rooms.ts
  - src/realtime/roomClient.ts
  - src/realtime/events.ts
  - server/events.ts
  - src/styles.css
tests:
  - server/__tests__/lobbyStaging.test.ts
  - server/__tests__/realtimeServer.test.ts
  - server/__tests__/roomGameLoop.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/game/__tests__/matchFlow.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - src/realtime/__tests__/lobbyClient.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - src/realtime/__tests__/events.test.ts
  - src/game/__tests__/mapVoting.test.ts
-->

---
### Requirement: Recent Match Records Are Readable

The server SHALL expose recent completed match records in newest-first order. The records store MUST retain at most 50 records. A recent read request MUST normalize the requested limit to a minimum of 1, a default of 10, and a maximum of 20.

#### Scenario: Recent reads return newest records first

- **WHEN** the store contains records ended at 10:00, 10:05, and 10:10
- **WHEN** a client requests recent records with limit 2
- **THEN** the response contains the 10:10 record first
- **THEN** the response contains the 10:05 record second
- **THEN** the response does not contain the 10:00 record

##### Example: recent ordering

| Stored endedAt values | Limit | Returned endedAt values |
| --------------------- | ----- | ----------------------- |
| 10:00, 10:05, 10:10 | 2 | 10:10, 10:05 |
| 10:00, 10:05, 10:10 | 10 | 10:10, 10:05, 10:00 |

#### Scenario: Request limit is normalized

- **WHEN** a client requests recent records with a missing, zero, negative, fractional, or too-large limit
- **THEN** the server normalizes the limit before reading records
- **THEN** the normalized limit is never lower than 1
- **THEN** the normalized limit is never higher than 20

##### Example: limit normalization

| Incoming limit | Normalized limit |
| -------------- | ---------------- |
| missing | 10 |
| 0 | 1 |
| -3 | 1 |
| 3.8 | 3 |
| 99 | 20 |

#### Scenario: Store trims records above retention limit

- **WHEN** the store would contain 51 records after appending a new record
- **THEN** the store keeps the 50 newest records by endedAt
- **THEN** the oldest record is removed from the persisted file


<!-- @trace
source: add-match-records
updated: 2026-06-13
code:
  - src/game/maps.ts
  - src/RecentMatchRecordsPanel.tsx
  - src/App.tsx
  - server/lobby.ts
  - server/matchRecords.ts
  - server/realtime.ts
  - src/game/types.ts
  - src/realtime/lobbyClient.ts
  - server/gameLoop.ts
  - server/rooms.ts
  - src/realtime/roomClient.ts
  - src/realtime/events.ts
  - server/events.ts
  - src/styles.css
tests:
  - server/__tests__/lobbyStaging.test.ts
  - server/__tests__/realtimeServer.test.ts
  - server/__tests__/roomGameLoop.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/game/__tests__/matchFlow.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - src/realtime/__tests__/lobbyClient.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - src/realtime/__tests__/events.test.ts
  - src/game/__tests__/mapVoting.test.ts
-->

---
### Requirement: Browser Displays Recent Match Results

The browser SHALL provide a recent match results surface in the multiplayer lobby. The surface MUST render server-provided records and MUST NOT block local practice, lobby room creation, staging, gameplay, or the match-ended overlay.

#### Scenario: Lobby renders recent records

- **WHEN** the browser receives recent match records containing room Alpha and room Bravo
- **THEN** the multiplayer lobby displays both records in newest-first order
- **THEN** each row identifies the winner, ended time or duration, ending map, map cycle, and participant ranking summary
- **THEN** the lobby remains usable for creating or joining rooms

#### Scenario: Empty records render an empty state

- **WHEN** the browser receives a recent records payload with an empty records array
- **THEN** the recent results surface displays an empty state
- **THEN** no uncaught React runtime error is thrown

#### Scenario: Match-ended overlay remains immediate result view

- **WHEN** a room client receives `server:match-ended`
- **THEN** the existing match-ended overlay still displays the just-finished match result
- **THEN** the recent results surface can later show the persisted record in the lobby
- **THEN** the recent results surface does not replace the immediate match-ended overlay


<!-- @trace
source: add-match-records
updated: 2026-06-13
code:
  - src/game/maps.ts
  - src/RecentMatchRecordsPanel.tsx
  - src/App.tsx
  - server/lobby.ts
  - server/matchRecords.ts
  - server/realtime.ts
  - src/game/types.ts
  - src/realtime/lobbyClient.ts
  - server/gameLoop.ts
  - server/rooms.ts
  - src/realtime/roomClient.ts
  - src/realtime/events.ts
  - server/events.ts
  - src/styles.css
tests:
  - server/__tests__/lobbyStaging.test.ts
  - server/__tests__/realtimeServer.test.ts
  - server/__tests__/roomGameLoop.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/game/__tests__/matchFlow.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - src/realtime/__tests__/lobbyClient.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - src/realtime/__tests__/events.test.ts
  - src/game/__tests__/mapVoting.test.ts
-->

---
### Requirement: Match Records Verification

The project SHALL verify match records through automated tests, TypeScript build, and served-browser checks. Verification MUST cover persistence, duplicate suppression, recent reads, realtime payloads, browser state handling, and roadmap/spec validation.

#### Scenario: Automated tests cover persistence behavior

- **WHEN** `npm test` runs
- **THEN** tests verify record creation from a match-ended payload
- **THEN** tests verify deterministic duplicate suppression
- **THEN** tests verify newest-first reads, limit normalization, missing-file initialization, corrupt-file failure, and retention trimming

#### Scenario: Automated tests cover realtime and browser state

- **WHEN** `npm test` runs
- **THEN** realtime contract tests verify match-record request and state payload serializability
- **THEN** browser client tests verify recent match records request and state handling
- **THEN** room game loop tests verify completed matches save exactly one record while emitting `server:match-ended`

#### Scenario: Build and served browser verify integration

- **WHEN** `npm run build` runs
- **THEN** TypeScript validates server storage, shared realtime event types, browser client state, and React UI
- **WHEN** the built app is served through the realtime server
- **THEN** completing a multiplayer match makes that result visible in the recent records surface
- **THEN** the recent records surface remains usable on desktop and narrow viewport layouts

<!-- @trace
source: add-match-records
updated: 2026-06-13
code:
  - src/game/maps.ts
  - src/RecentMatchRecordsPanel.tsx
  - src/App.tsx
  - server/lobby.ts
  - server/matchRecords.ts
  - server/realtime.ts
  - src/game/types.ts
  - src/realtime/lobbyClient.ts
  - server/gameLoop.ts
  - server/rooms.ts
  - src/realtime/roomClient.ts
  - src/realtime/events.ts
  - server/events.ts
  - src/styles.css
tests:
  - server/__tests__/lobbyStaging.test.ts
  - server/__tests__/realtimeServer.test.ts
  - server/__tests__/roomGameLoop.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/game/__tests__/matchFlow.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - src/realtime/__tests__/lobbyClient.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - src/realtime/__tests__/events.test.ts
  - src/game/__tests__/mapVoting.test.ts
-->