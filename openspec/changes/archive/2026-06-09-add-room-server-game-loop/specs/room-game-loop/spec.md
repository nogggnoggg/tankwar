## ADDED Requirements

### Requirement: Room Event Contracts

The room game loop SHALL define shared serializable TypeScript event names and payload contracts for Phase 3 room membership, player input, room state broadcast, map voting, ready transitions, room errors, and match completion. Payloads MUST contain only JSON-compatible primitives, arrays, and plain objects. These events SHALL extend the Phase 2 realtime event contract without removing `client:hello`, `server:welcome`, `server:client-count`, `client:test-message`, or `server:test-message`.

#### Scenario: Shared room event names are defined

- **WHEN** server and browser room code reference Phase 3 room events
- **THEN** both sides use shared event names for `client:join-room`, `server:room-joined`, `server:room-state`, `client:player-input`, `client:room-ready`, `client:map-vote`, `server:match-ended`, and `server:room-error`
- **THEN** neither side duplicates hard-coded room event strings outside the shared contract module

#### Scenario: Room payloads are serializable

- **WHEN** a Phase 3 room payload is copied or serialized
- **THEN** the payload contains only JSON-compatible primitives, arrays, and plain objects
- **THEN** the payload contains no DOM, Canvas, React, Socket.IO socket instance, timer handle, function, or class instance references

##### Example: core room payload fields

| Payload | Required fields |
| ------- | --------------- |
| `ClientJoinRoomPayload` | `roomId`, `setup` |
| `ServerRoomJoinedPayload` | `roomId`, `clientId`, `playerId`, `roomStatus`, `setup` |
| `ServerRoomStatePayload` | `roomId`, `roomStatus`, `players`, `tick`, `serverTime`, `gameState`, `readyPlayerIds` |
| `ClientPlayerInputPayload` | `roomId`, `input`, `sequence`, `sentAt` |
| `ClientRoomReadyPayload` | `roomId` |
| `ClientMapVotePayload` | `roomId`, `mapId` |
| `ServerMatchEndedPayload` | `roomId`, `winnerId`, `loserId`, `winnerClientId`, `loserClientId`, `startedAt`, `endedAt`, `durationMs`, `finalScores`, `roundsPerMap`, `endingMapId`, `mapCycle` |
| `ServerRoomErrorPayload` | `code`, `message`, optional `roomId` |

---
### Requirement: Room Membership And Setup

The server SHALL support in-memory two-player rooms over the Phase 2 same-origin Socket.IO server. A room MUST have at most two assigned player slots, `p1` and `p2`. The room setup MUST use the current setup snapshot fields from Phase 2: `roundsPerMap`, selected starting map id, and available map ids.

#### Scenario: First client creates a waiting room

- **WHEN** a connected client emits `client:join-room` with room id `alpha` and a valid setup snapshot
- **THEN** the server creates room `alpha` if it does not exist
- **THEN** the server assigns that client to player slot `p1`
- **THEN** the server emits `server:room-joined` to that client with room id `alpha`, the Socket.IO client id, player id `p1`, waiting room status, and the accepted setup snapshot
- **THEN** gameplay simulation does not advance while the room has one assigned player

#### Scenario: Second client starts the room match

- **WHEN** a second connected client emits `client:join-room` for existing room `alpha`
- **THEN** the server assigns that client to player slot `p2`
- **THEN** the server starts the room match from the accepted setup snapshot
- **THEN** the initial room `GameState` has status `playing`, round `1`, mapCycle `1`, and currentMapId equal to the selected starting map id
- **THEN** both assigned clients receive `server:room-state` for the same room and the same server-controlled `GameState`

#### Scenario: Full room rejects another client

- **WHEN** room `alpha` already has assigned player slots `p1` and `p2`
- **WHEN** a third connected client emits `client:join-room` for room `alpha`
- **THEN** the server emits `server:room-error` to the third client with a room-full code
- **THEN** the server does not replace either assigned player slot
- **THEN** the room `GameState` remains unchanged

#### Scenario: Unsupported setup is normalized

- **WHEN** a client joins a room with unsupported `roundsPerMap` or an unsupported selected starting map id
- **THEN** the server normalizes setup using the current supported rounds-per-map values and local map catalog rules
- **THEN** the accepted setup snapshot in `server:room-joined` contains a supported `roundsPerMap`, selected starting map id, and available map ids
- **THEN** the server does not crash from the unsupported setup payload

##### Example: room setup values

| Incoming `roundsPerMap` | Incoming selected map | Accepted `roundsPerMap` | Accepted selected map |
| ----------------------- | --------------------- | ----------------------- | --------------------- |
| `3` | `training-yard` | `3` | `training-yard` |
| `7` | `crossfire` | `7` | `crossfire` |
| `4` | `unknown-map` | default supported value | `training-yard` |

---
### Requirement: Server-Authoritative Game Loop

The room server SHALL own the authoritative `GameState` for active rooms. Assigned clients SHALL send serialized `PlayerInput` values, and the server SHALL apply the latest input for each assigned player on authoritative ticks. Browser clients in room mode MUST render server room state snapshots and MUST NOT advance the authoritative room `GameState` locally.

#### Scenario: Player input drives server state

- **WHEN** both assigned clients are in a playing room
- **WHEN** the `p1` client emits `client:player-input` with `moveForward` set to true and a positive sequence number
- **THEN** the server stores that input as the latest input for `p1`
- **THEN** the next authoritative tick applies `p1` input and the latest `p2` input to the room `GameState`
- **THEN** the server broadcasts `server:room-state` with an increased tick value and the updated `GameState`

#### Scenario: Unassigned input does not mutate room state

- **WHEN** a connected client that is not assigned to room `alpha` emits `client:player-input` for room `alpha`
- **THEN** the server ignores or rejects that input with `server:room-error`
- **THEN** the authoritative `GameState` for room `alpha` remains unchanged by that payload

#### Scenario: Ended room ignores gameplay input

- **WHEN** room `alpha` has room status `ended`
- **WHEN** an assigned client emits `client:player-input` for room `alpha`
- **THEN** the server does not apply that input to the room `GameState`
- **THEN** no additional gameplay tick resumes for that room

#### Scenario: Server loop uses deterministic game helpers

- **WHEN** a room tick applies the same previous `GameState`, same latest player inputs, and same elapsed milliseconds twice in a test-controlled loop
- **THEN** both resulting `GameState` values are equivalent
- **THEN** the server tick does not depend on React component state, DOM keyboard events, Canvas drawing state, browser animation frames, or client wall-clock authority

---
### Requirement: Room Round And Map-Cycle Flow

The room game loop SHALL preserve the current map-cycle gameplay contracts while controlling transitions on the server. A non-final round requires both assigned players to be ready before the next same-map round starts. A tied final round within a map cycle requires map voting before the next map cycle starts. Scores SHALL be cumulative across map cycles until match completion.

#### Scenario: Non-final round waits for both players ready

- **WHEN** a projectile hit occurs in a room playing round `1` of `3`
- **THEN** the authoritative `GameState` status becomes `round-over`
- **THEN** the server stops advancing tank movement, reload timers, and projectiles for that room
- **WHEN** only one assigned player emits `client:room-ready`
- **THEN** the server keeps the room in `round-over`
- **WHEN** both assigned players have emitted `client:room-ready`
- **THEN** the server starts round `2` on the same current map
- **THEN** cumulative scores are preserved and active projectiles are removed

#### Scenario: Tied completed map cycle enters map voting

- **WHEN** a projectile hit completes the final configured round of a room map cycle
- **WHEN** cumulative scores are tied after the hit
- **THEN** the room does not emit `server:match-ended`
- **THEN** the server transitions the authoritative `GameState` to `map-vote`
- **THEN** map voting uses the room's available map ids and assigned player ids as required voters

#### Scenario: Map vote starts next tied-cycle map

- **WHEN** a room is in `map-vote` status after a tied completed map cycle
- **WHEN** both assigned players emit valid `client:map-vote` payloads
- **THEN** the server resolves the map vote using the existing unique-winner and injected tie-breaker semantics
- **THEN** the selected map becomes `currentMapId`
- **THEN** round resets to `1`, mapCycle increments by `1`, scores are preserved, tanks spawn from the selected map, and projectiles are removed

#### Scenario: Invalid room transition command is rejected

- **WHEN** a client emits `client:room-ready` or `client:map-vote` for a room state where that command is not valid
- **THEN** the server ignores or rejects the command with `server:room-error`
- **THEN** the room does not skip required ready or voting conditions

---
### Requirement: Match Completion Event

The room game loop SHALL complete a 1v1 match at a map-cycle boundary when cumulative scores have a leader. The server MUST emit exactly one `server:match-ended` payload per completed room match. The payload SHALL contain winner, loser, room, start time, end time, and duration information required by the roadmap Phase 4 handoff. Phase 3 SHALL NOT persist the match result.

#### Scenario: Leader at map-cycle boundary ends match

- **WHEN** a projectile hit completes the final configured round of a room map cycle
- **WHEN** cumulative scores are not tied after the hit
- **THEN** the server sets room status to `ended`
- **THEN** the server emits `server:match-ended` exactly once to clients in that room
- **THEN** the payload identifies winnerId, loserId, winnerClientId, loserClientId, roomId, startedAt, endedAt, durationMs, finalScores, roundsPerMap, endingMapId, and mapCycle
- **THEN** the room stops accepting gameplay input

#### Scenario: Match end payload duration is derived from server timestamps

- **WHEN** a room match starts at `2026-06-08T10:00:00.000Z`
- **WHEN** the same room match ends at `2026-06-08T10:02:15.250Z`
- **THEN** the `server:match-ended` payload contains `startedAt` equal to `2026-06-08T10:00:00.000Z`
- **THEN** the payload contains `endedAt` equal to `2026-06-08T10:02:15.250Z`
- **THEN** the payload contains `durationMs` equal to `135250`

#### Scenario: Completed match is not persisted in Phase 3

- **WHEN** a room match emits `server:match-ended`
- **THEN** the server does not write the match result to a database, file, or external service
- **THEN** persistence remains the responsibility of the later `match-records` capability

---
### Requirement: Disconnect And Room Cleanup

The room server SHALL handle disconnects without leaving active gameplay loops running for rooms that no longer have two assigned players. Disconnect handling MUST preserve server stability and MUST broadcast the resulting room status to remaining assigned clients when any remain connected.

#### Scenario: Assigned player disconnects during active match

- **WHEN** a room has assigned `p1` and `p2` clients and status `playing`
- **WHEN** one assigned client disconnects
- **THEN** the server stops authoritative tick advancement for that room
- **THEN** the room status becomes `abandoned` or returns to waiting with a cleared missing player slot
- **THEN** any remaining assigned client receives `server:room-state` reflecting the changed room status

#### Scenario: Empty room releases resources

- **WHEN** every client assigned to room `alpha` has disconnected
- **THEN** the server stops any active loop for room `alpha`
- **THEN** the server removes room `alpha` from the active room registry or marks it eligible for immediate cleanup
- **THEN** later room ticks do not broadcast state for room `alpha`

---
### Requirement: Browser Room Client Mode

The browser frontend SHALL expose a room mode for two-tab realtime play while preserving the existing local-only game. In room mode, the browser SHALL join a room, display room id and assigned player slot, send keyboard input for the assigned slot, render the latest server room `GameState`, and display match ended state from the server.

#### Scenario: Browser joins room and displays assigned slot

- **WHEN** the React app is served from the realtime server
- **WHEN** the user joins room `alpha`
- **THEN** the browser emits `client:join-room` with room id `alpha` and the current setup snapshot
- **THEN** after `server:room-joined`, the UI shows room id `alpha` and the assigned player slot `p1` or `p2`

#### Scenario: Browser renders server-controlled game state

- **WHEN** the browser is in room mode and receives `server:room-state`
- **THEN** the Canvas renders the `GameState` from that payload
- **THEN** the browser room mode does not call the local animation-frame update loop to mutate the authoritative room `GameState`

#### Scenario: Local-only game remains usable without realtime room

- **WHEN** the app is served from a frontend-only development server or no room has been joined
- **THEN** the existing pre-match setup and local keyboard gameplay remain usable
- **THEN** the absence of room events does not throw an uncaught React runtime error

#### Scenario: Match ended state is visible in the browser

- **WHEN** the browser receives `server:match-ended` for its current room
- **THEN** the UI shows the winner, loser, final score, room id, and duration from the payload
- **THEN** room input controls no longer send gameplay input for that ended room

---
### Requirement: Room Game Loop Verification

The project SHALL include automated and manual verification for Phase 3 room gameplay. Automated tests MUST cover real Socket.IO room membership with two clients, player slot assignment, server-authoritative input application, room state broadcast, ready transitions, tied map-cycle voting, match end payload, and disconnect cleanup.

#### Scenario: Automated room tests use two Socket.IO clients

- **WHEN** the test command runs
- **THEN** tests start the realtime server on an ephemeral local port
- **THEN** at least two Socket.IO clients join the same room
- **THEN** tests verify assigned `p1` and `p2` slots, room state broadcasts, input-driven authoritative state changes, and disconnect cleanup

#### Scenario: Automated tests verify match completion payload

- **WHEN** the test command runs
- **THEN** tests drive or construct a room state that completes a map cycle with a non-tied final score
- **THEN** tests verify `server:match-ended` is emitted exactly once
- **THEN** tests verify the payload contains winner, loser, room, startedAt, endedAt, durationMs, finalScores, roundsPerMap, endingMapId, and mapCycle

#### Scenario: Build verifies shared room contracts

- **WHEN** the build command runs
- **THEN** TypeScript validates shared room event types, server room modules, browser room client modules, and imports from the existing game modules
- **THEN** Vite builds the React frontend successfully

#### Scenario: Browser smoke verifies two-tab room play

- **WHEN** the built app is served through the realtime server
- **WHEN** two browser tabs join the same room
- **THEN** both tabs show connected realtime status, the same room id, distinct assigned player slots, and server-controlled gameplay state
- **THEN** input from at least one tab affects the server-broadcast `GameState`
- **THEN** completing the configured match displays the match ended result in both tabs
