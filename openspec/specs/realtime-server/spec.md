# realtime-server Specification

## Purpose

This spec defines the current Phase 2 local realtime foundation for TankWar. It covers the local Express server, same-origin Socket.IO endpoint, shared serializable realtime event contracts, browser connection status, setup snapshot handshake, client count broadcasts, and Phase 2 test message exchange that later room and server-game-loop phases must inherit.

## Requirements

### Requirement: Local Realtime Server

The realtime server SHALL provide a local Node.js HTTP server using Express and Socket.IO. The server MUST serve the built React application assets and the Socket.IO endpoint from the same origin.

#### Scenario: Server starts on a local port

- **WHEN** the realtime server command starts with a free local port
- **THEN** the process listens for HTTP requests on that port
- **THEN** the startup output identifies the listening URL or port

#### Scenario: Server serves built frontend assets

- **WHEN** the frontend build output exists
- **WHEN** a browser requests the realtime server root URL
- **THEN** the server responds with the React application HTML
- **THEN** the browser can load the frontend assets from the same server origin

#### Scenario: Missing build output is reported clearly

- **WHEN** the realtime server is started or requested without required frontend build output
- **THEN** the server reports that the build output is missing
- **THEN** the server does not silently serve an empty page

#### Scenario: Socket.IO endpoint shares the server origin

- **WHEN** a Socket.IO client connects to the realtime server origin
- **THEN** the Socket.IO handshake succeeds without requiring a separate frontend origin
- **THEN** the server associates the connection with a Socket.IO client id

---
### Requirement: Realtime Event Contracts

The realtime server and browser client SHALL share serializable TypeScript event names and payload contracts for Phase 2 connection lifecycle and test messaging. Payloads MUST contain only JSON-compatible primitives, arrays, and plain objects. The `server:client-count` payload SHALL report connected Socket.IO sockets and socket ids; it MUST NOT be interpreted as a human user count, browser-window count, room player count, or active room count. Phase 2 events MUST NOT transport authoritative gameplay state, continuous player input, room membership, or match result persistence data.

#### Scenario: Shared event names are defined

- **WHEN** server and client code reference realtime events
- **THEN** both sides use shared event names for `client:hello`, `server:welcome`, `server:client-count`, `client:test-message`, and `server:test-message`
- **THEN** neither side requires duplicated hard-coded event strings outside the shared contract module

#### Scenario: Client hello carries Phase 1.6 setup snapshot

- **WHEN** the browser client connects to the realtime server
- **THEN** the client emits `client:hello` with a setup snapshot
- **THEN** the setup snapshot contains `roundsPerMap`, selected starting map id, and available map ids

##### Example: client hello setup snapshot

| Field | Example Value |
| ----- | ------------- |
| `roundsPerMap` | 3 |
| `selectedStartingMapId` | `training-yard` |
| `availableMapIds` | `training-yard`, `crossfire` |

#### Scenario: Server welcome acknowledges the client

- **WHEN** the server receives a valid `client:hello` payload
- **THEN** the server emits `server:welcome` to that client
- **THEN** the welcome payload contains the Socket.IO client id, connected socket count, server time, and the received setup snapshot

#### Scenario: Socket count is broadcast on lifecycle changes

- **WHEN** a Socket.IO socket connects or disconnects from the realtime server
- **THEN** the server broadcasts `server:client-count`
- **THEN** the payload `connectedClients` equals the current connected Socket.IO socket count included in the broadcast
- **THEN** the payload `clientIds` contains serializable Socket.IO socket id values for the same counted sockets
- **THEN** the payload is not used as the authoritative count of human users, browser windows, room players, or active rooms

---
### Requirement: Browser Realtime Client Status

The browser frontend SHALL include a Socket.IO client integration that reports realtime connection status and connected socket count without blocking local gameplay. The existing local browser game shell SHALL remain usable when no realtime server is available. Browser lifecycle cleanup MUST actively disconnect realtime and room sockets during supported page exit events, while server-side Socket.IO disconnect and timeout handling remains the fallback for abrupt exits.

#### Scenario: Browser shows connected socket status

- **WHEN** the React app is served from the realtime server
- **WHEN** the Socket.IO connection succeeds
- **THEN** the UI shows connected realtime status
- **THEN** the UI exposes the current connected Socket.IO socket count after the server broadcasts it
- **THEN** the UI label for that count does not describe it as human users, browser windows, room players, or active rooms

#### Scenario: Browser disconnects active sockets on page exit events

- **WHEN** the browser has an active realtime status socket or room gameplay socket
- **WHEN** the browser dispatches `pagehide` or `beforeunload`
- **THEN** the frontend calls disconnect on the realtime status socket if it exists
- **THEN** the frontend calls disconnect on the room gameplay socket if it exists
- **THEN** repeated lifecycle events do not throw an uncaught runtime error

#### Scenario: Browser remains usable without realtime server

- **WHEN** the React app is served from a frontend-only development server
- **WHEN** no Socket.IO server is reachable
- **THEN** the UI shows disconnected or unavailable realtime status
- **THEN** the pre-match setup and local gameplay remain usable
- **THEN** no uncaught React runtime error is thrown because realtime is unavailable

#### Scenario: Setup snapshot follows current local setup choices

- **WHEN** the user changes rounds per map or selected starting map before connecting or reconnecting
- **THEN** the next `client:hello` setup snapshot reflects the current local setup choices
- **THEN** the selected starting map id remains a serializable local map id

---
### Requirement: Realtime Test Message Exchange

The realtime server SHALL support a Phase 2 test message event that proves two connected clients can exchange a Socket.IO event through the server. This event MUST be limited to connection verification and MUST NOT be treated as gameplay chat, room chat, or match state.

#### Scenario: Two clients exchange a test message

- **WHEN** two Socket.IO clients are connected to the realtime server
- **WHEN** one client emits `client:test-message` with non-empty message text and a sent timestamp
- **THEN** the server broadcasts `server:test-message`
- **THEN** the receiving payload contains sender client id, message text, original sent timestamp, and server received timestamp

##### Example: test message payload

| Field | Example Value |
| ----- | ------------- |
| `message` | `phase-2-smoke` |
| `sentAt` | `2026-06-08T13:00:00.000Z` |
| `receivedAt` | server-generated ISO timestamp |

#### Scenario: Empty test message is not broadcast

- **WHEN** a client emits `client:test-message` with empty message text
- **THEN** the server does not broadcast `server:test-message` for that payload
- **THEN** connected clients remain connected

---
### Requirement: Realtime Verification

The project SHALL include automated and manual verification for Phase 2 realtime behavior and the Phase 3 socket-count clarification. Verification MUST cover server startup helpers, two-client Socket.IO connection lifecycle, shared event payloads, frontend build integration, explicit disconnect count updates, page lifecycle disconnect behavior, and browser smoke testing.

#### Scenario: Automated realtime tests use two clients

- **WHEN** the test command runs
- **THEN** tests start the realtime server on an ephemeral local port
- **THEN** at least two Socket.IO clients connect to that server
- **THEN** tests verify welcome payloads, connected socket count updates, test message broadcast, and explicit disconnect count updates

#### Scenario: Build verifies frontend and server integration

- **WHEN** the build command runs
- **THEN** TypeScript validates shared realtime event types, server modules, and browser client modules
- **THEN** Vite builds the React frontend successfully

#### Scenario: Browser smoke verifies two tabs

- **WHEN** the built app is served through the realtime server
- **WHEN** two browser tabs open the server URL
- **THEN** both tabs show connected realtime status
- **THEN** the connected socket count reaches at least 2
- **THEN** the UI labels the count as Socket.IO sockets or equivalent socket-count wording
- **THEN** a test message sent from one tab is visible through the realtime event path

#### Scenario: Browser smoke verifies close and reopen semantics

- **WHEN** the built app is served through the realtime server
- **WHEN** two connected browser pages are closed and two new pages are opened
- **THEN** the realtime HUD presents the number as a socket count rather than a player or browser-window count
- **THEN** sockets from the closed pages are removed after explicit disconnect delivery or Socket.IO timeout processing

---
### Requirement: Lobby Realtime Event Contracts

The realtime server and browser client SHALL share serializable TypeScript event names and payload contracts for lobby profile, lobby chat, lobby state, room creation, room staging, room exit, room kick, room closed, and lobby errors. Payloads MUST contain only JSON-compatible primitives, arrays, and plain objects. These events MUST extend the existing realtime contract without removing `client:hello`, `server:welcome`, `server:client-count`, `client:test-message`, or `server:test-message`.

#### Scenario: Shared lobby event names are defined

- **WHEN** server and client code reference lobby events
- **THEN** both sides use shared event names for profile updates, lobby chat, lobby state, create room, join lobby room, room staging state, room ready, leave room, kick room player, room closed, room kicked, and lobby errors
- **THEN** neither side duplicates hard-coded lobby event strings outside the shared contract module

#### Scenario: Lobby payloads are serializable

- **WHEN** a lobby payload is copied or serialized
- **THEN** the payload contains only JSON-compatible primitives, arrays, and plain objects
- **THEN** the payload contains no DOM, Canvas, React, Socket.IO socket instance, timer handle, function, or class instance references

##### Example: core lobby payload fields

| Payload | Required fields |
| ------- | --------------- |
| player profile | displayName |
| lobby player | clientId, displayName, inRoomId |
| lobby chat message | messageId, clientId, displayName, message, sentAt |
| create room | roomName, capacity, setup |
| room summary | roomId, roomName, hostClientId, hostDisplayName, capacity, joinedCount, status |
| room staging state | roomId, roomName, capacity, hostClientId, participants, readyClientIds, status |
| lobby error | code, message, optional roomId |

#### Scenario: Socket count remains diagnostic

- **WHEN** lobby events report players or room participants
- **THEN** those values are derived from lobby and room staging records
- **THEN** `server:client-count` remains diagnostic Socket.IO socket-count data
- **THEN** socket count is not used as lobby player count, room joined count, room capacity, or ready participant count

---
### Requirement: Browser Lobby Client Status

The browser frontend SHALL include a lobby client integration that reports lobby state and room staging state without blocking local-only gameplay when realtime is unavailable.

#### Scenario: Browser receives lobby state

- **WHEN** the React app is served from the realtime server
- **WHEN** the Socket.IO connection succeeds
- **THEN** the browser can submit or update a display name
- **THEN** the browser receives lobby state containing players, rooms, and recent lobby chat messages

#### Scenario: Browser remains usable without realtime lobby

- **WHEN** the React app is served from a frontend-only development server
- **WHEN** no Socket.IO server is reachable
- **THEN** local-only pre-match setup and local gameplay remain usable
- **THEN** no uncaught React runtime error is thrown because lobby realtime is unavailable

#### Scenario: Browser disconnects lobby session on page exit

- **WHEN** the browser has an active lobby or room staging session
- **WHEN** the browser dispatches `pagehide` or `beforeunload`
- **THEN** the frontend disconnects the active realtime session where the browser delivers that event
- **THEN** server-side Socket.IO disconnect cleanup remains the fallback for abrupt exits

---
### Requirement: Lobby Realtime Verification

The project SHALL include automated verification for lobby realtime contracts, server behavior, browser client state handling, and socket-count separation.

#### Scenario: Automated realtime tests cover lobby events

- **WHEN** the test command runs
- **THEN** tests start the realtime server on an ephemeral local port
- **THEN** multiple Socket.IO clients can set display names, exchange lobby chat, create rooms, join rooms, ready, leave, kick, and receive lobby state updates

#### Scenario: Build verifies lobby contracts

- **WHEN** the build command runs
- **THEN** TypeScript validates shared lobby event types, server lobby modules, browser lobby client modules, and imports from existing realtime modules
- **THEN** Vite builds the React frontend successfully

---
### Requirement: Explicit Lobby Player Session Activation

The realtime server SHALL create or update lobby player records only from lobby participation events. Diagnostic realtime events MUST NOT create lobby players, room participants, ready states, or room list entries.

#### Scenario: Diagnostic hello does not create lobby player

- **WHEN** a socket connects and emits `client:hello`
- **THEN** the server updates diagnostic realtime socket status through the normal Socket.IO lifecycle
- **THEN** the server does not create a lobby player record for that socket from `client:hello`
- **THEN** lobby player count remains unchanged by that diagnostic event

#### Scenario: Lobby profile activates lobby player

- **WHEN** a connected socket emits `client:set-player-profile` with display name `Alice`
- **THEN** the server creates or updates a lobby player record for that socket
- **THEN** lobby state broadcasts include Alice as a lobby player
- **THEN** diagnostic socket count remains separate from lobby player count

#### Scenario: Lobby room commands activate lobby player

- **WHEN** a connected socket emits a valid lobby room command before setting a display name
- **THEN** the server creates a lobby player record with a default session display name
- **THEN** the command uses that lobby player record for room creation, join, ready, leave, or kick authorization

#### Scenario: Disconnect cleans only registered lobby participation

- **WHEN** a socket disconnects without an associated lobby player record
- **THEN** the server removes the socket from diagnostic realtime status through Socket.IO lifecycle handling
- **THEN** no lobby room is closed because of that diagnostic-only socket
- **WHEN** a socket disconnects with an associated lobby player record in a staging room
- **THEN** the server applies the existing lobby exit semantics for that registered player

---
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

---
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

<!-- @trace
source: add-multiplayer-map-selection-new-maps
updated: 2026-06-13
code:
  - src/App.tsx
  - src/realtime/lobbyClient.ts
  - src/styles.css
  - server/lobby.ts
  - src/game/types.ts
  - src/realtime/roomClient.ts
  - src/realtime/events.ts
  - server/gameLoop.ts
  - src/game/maps.ts
  - server/rooms.ts
tests:
  - server/__tests__/roomGameLoop.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - src/game/__tests__/matchFlow.test.ts
  - server/__tests__/lobbyStaging.test.ts
  - src/game/__tests__/mapVoting.test.ts
  - src/realtime/__tests__/events.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/realtime/__tests__/lobbyClient.test.ts
-->

---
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
### Requirement: Production Socket Session Cleanup

The realtime server SHALL remove stale session state for sockets that leave explicitly, disconnect during browser lifecycle handling, or time out through Socket.IO fallback processing. Socket cleanup MUST remove the socket from diagnostic socket counts, lobby player presence, staging membership, room gameplay roles, pending-player reservations, and spectator lists. Reconnecting from the same browser MUST create a fresh session unless the existing socket is still connected.

#### Scenario: Explicit leave before disconnect cleans the room role

- **WHEN** a browser emits the existing leave-room contract for room Alpha
- **THEN** the realtime server removes that socket from Alpha through room role cleanup
- **WHEN** the same socket disconnects afterward
- **THEN** disconnect cleanup does not re-add the socket to Alpha
- **THEN** diagnostic socket count and lobby presence do not include the disconnected socket

#### Scenario: Browser lifecycle disconnect cleans session state

- **WHEN** the browser delivers pagehide or beforeunload for an active multiplayer session
- **THEN** the frontend disconnects active lobby, staging, gameplay, pending-player, or spectator sockets that exist
- **THEN** the realtime server processes the Socket.IO disconnect event through session cleanup
- **THEN** remaining clients receive updated lobby-state or room-state payloads when their visible state changes

#### Scenario: Socket.IO timeout cleans abrupt browser close

- **WHEN** a browser process closes without sending leave-room or lifecycle disconnect
- **WHEN** Socket.IO timeout processing marks that socket disconnected
- **THEN** the realtime server removes that socket's lobby player, staging participant, active player, pending-player, and spectator records
- **THEN** Server Players no longer lists that socket after the cleanup broadcast
- **THEN** Open Rooms no longer lists an empty room caused by that socket

#### Scenario: Reconnect starts from fresh session state

- **WHEN** a browser reconnects after its previous socket was cleaned up
- **THEN** the server assigns a new current socket session
- **THEN** the new session does not inherit stale room membership, pending-player reservation, spectator role, ready state, map vote, or match-ended state from the cleaned socket
- **THEN** the player appears in lobby presence only after the current session registers its display name or default name

<!-- @trace
source: fix-production-url-and-stale-lobby-cleanup
updated: 2026-06-13
code:
  - dist-server/maps/split-field/map.json
  - public/maps/split-field/map.json
  - src/styles.css
  - public/maps/fortress-grid/map.json
  - src/App.tsx
  - zbpack.json
  - src/game/mapPackageSchema.ts
  - dist-server/maps/desert-base/map.json
  - public/maps/catalog.json
  - public/maps/desert-base/map.json
  - tsconfig.node.json
  - dist-server/maps/crossfire/map.json
  - dist-server/index.js
  - src/realtime/roomClient.ts
  - public/maps/training-yard/map.json
  - src/realtime/lobbyClient.ts
  - zeabur-persistent.template.yaml
  - scripts/zeabur-smoke.mjs
  - server/events.ts
  - package.json
  - vite.server.config.ts
  - AGENTS.md
  - src/realtime/events.ts
  - server/realtime.ts
  - dist-server/maps/fortress-grid/map.json
  - server/lobby.ts
  - vite.server.config.js
  - dist-server/maps/training-yard/map.json
  - public/maps/crossfire/map.json
  - src/game/maps.ts
  - src/game/types.ts
  - server/rooms.ts
  - dist-server/maps/catalog.json
  - vite.server.config.d.ts
  - docs/deployment/zeabur.md
  - CLAUDE.md
  - server/gameLoop.ts
  - src/RecentMatchRecordsPanel.tsx
  - src/game/render.ts
  - server/matchRecords.ts
tests:
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - server/__tests__/roomGameLoop.test.ts
  - src/game/__tests__/mapPackageSchema.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/game/__tests__/mapVoting.test.ts
  - src/realtime/__tests__/lobbyClient.test.ts
  - server/__tests__/lobbyStaging.test.ts
  - src/game/__tests__/matchFlow.test.ts
  - src/game/__tests__/render.test.ts
  - server/__tests__/realtimeServer.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/realtime/__tests__/events.test.ts
-->