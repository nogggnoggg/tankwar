## MODIFIED Requirements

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
