## ADDED Requirements

### Requirement: Production Lobby Residue Cleanup

The lobby SHALL remove stale player and room records from the public deployment after explicit Lobby return, staging exit, gameplay leave, hoster leave, browser disconnect, and Socket.IO timeout cleanup. A fresh lobby state MUST NOT include validation residue such as room `Persistent Vertical 178134569453` or player `Persist A` after the cleanup has completed. Lobby room list and Server Players data MUST be derived from current connected lobby, staging, active player, pending-player, and spectator records only.

#### Scenario: Fresh lobby excludes validation residue

- **WHEN** a new browser session opens the public lobby after cleanup
- **THEN** Server Players does not include `Persist A`
- **THEN** Open Rooms does not include `Persistent Vertical 178134569453`
- **THEN** lobby counts are derived from current connected records only

#### Scenario: Visible Lobby action clears player room presence

- **WHEN** an active player, pending player, or spectator chooses the visible Lobby action from a playing room
- **THEN** the browser sends the existing leave-room contract when the room connection is available
- **THEN** the server removes that client from its active, pending, or spectator role in that room
- **THEN** the next lobby-state payload represents that client as a lobby player or removes it if the socket disconnected
- **THEN** the room list excludes the room if no active players, pending players, or spectators remain

#### Scenario: Disconnect timeout clears lobby player residue

- **WHEN** a browser closes without delivering a client-side lifecycle disconnect
- **WHEN** Socket.IO disconnect or heartbeat timeout processing runs for that socket
- **THEN** the server removes the socket's lobby player record
- **THEN** the server removes any staging participant, active player, pending-player reservation, or spectator record owned by that socket
- **THEN** the next lobby-state payload excludes stale Server Players entries for that socket

#### Scenario: Empty gameplay room is removed from lobby list

- **WHEN** every active player, pending player, and spectator has left or disconnected from a gameplay room
- **THEN** the next lobby-state payload excludes that room from Open Rooms
- **THEN** the room cannot be joined, spectated, or displayed as an in-progress room
- **THEN** a later room with the same display name starts from fresh room state

#### Scenario: Cleanup broadcasts updated lobby state

- **WHEN** cleanup changes any lobby player record or room list entry
- **THEN** connected lobby clients receive a lobby-state payload reflecting the updated player counts and room list
- **THEN** disconnected sockets do not remain visible through Server Players or Open Rooms
