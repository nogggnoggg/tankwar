## ADDED Requirements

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
