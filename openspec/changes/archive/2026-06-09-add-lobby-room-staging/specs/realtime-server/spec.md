## ADDED Requirements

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
