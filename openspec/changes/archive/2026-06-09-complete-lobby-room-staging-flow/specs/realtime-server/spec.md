## ADDED Requirements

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
