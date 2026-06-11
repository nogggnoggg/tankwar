## ADDED Requirements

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

The realtime server and browser client SHALL share serializable TypeScript event names and payload contracts for Phase 2 connection lifecycle and test messaging. Payloads MUST contain only JSON-compatible primitives, arrays, and plain objects. Phase 2 events MUST NOT transport authoritative gameplay state, continuous player input, room membership, or match result persistence data.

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
- **THEN** the welcome payload contains the Socket.IO client id, connected client count, server time, and the received setup snapshot

#### Scenario: Client count is broadcast on lifecycle changes

- **WHEN** a client connects or disconnects
- **THEN** the server broadcasts `server:client-count`
- **THEN** the payload contains the current connected client count and serializable client id values

---
### Requirement: Browser Realtime Client Status

The browser frontend SHALL include a Socket.IO client integration that reports realtime connection status without blocking local gameplay. The existing local browser game shell SHALL remain usable when no realtime server is available.

#### Scenario: Browser shows connected status

- **WHEN** the React app is served from the realtime server
- **WHEN** the Socket.IO connection succeeds
- **THEN** the UI shows connected realtime status
- **THEN** the UI exposes the current connected client count after the server broadcasts it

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

The project SHALL include automated and manual verification for Phase 2 realtime behavior. Verification MUST cover server startup helpers, two-client Socket.IO connection lifecycle, shared event payloads, frontend build integration, and browser smoke testing.

#### Scenario: Automated realtime tests use two clients

- **WHEN** the test command runs
- **THEN** tests start the realtime server on an ephemeral local port
- **THEN** at least two Socket.IO clients connect to that server
- **THEN** tests verify welcome payloads, connected client count updates, test message broadcast, and disconnect count updates

#### Scenario: Build verifies frontend and server integration

- **WHEN** the build command runs
- **THEN** TypeScript validates shared realtime event types, server modules, and browser client modules
- **THEN** Vite builds the React frontend successfully

#### Scenario: Browser smoke verifies two tabs

- **WHEN** the built app is served through the realtime server
- **WHEN** two browser tabs open the server URL
- **THEN** both tabs show connected realtime status
- **THEN** the connected client count reaches at least 2
- **THEN** a test message sent from one tab is visible through the realtime event path
