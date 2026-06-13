## MODIFIED Requirements

### Requirement: Disconnect And Room Cleanup

The room server SHALL handle room socket disconnects without leaving player slots, pending reservations, spectator records, active gameplay loops, or room state broadcasts running for rooms that cannot continue. Disconnect handling MUST preserve server stability, MUST release any player slot, pending reservation, or spectator record owned by the disconnected socket, and MUST broadcast the resulting room status to remaining connected clients when any remain connected. An active player disconnect MUST keep the room playable when at least two active players remain after cleanup. Abrupt browser exits that do not deliver a client-side lifecycle disconnect SHALL still be cleaned through Socket.IO disconnect or heartbeat timeout processing.

#### Scenario: Active player disconnect continues playable multiplayer match

- **WHEN** room Alpha has status playing with active player slots p1, p2, and p3
- **WHEN** the socket assigned to p2 disconnects
- **THEN** the server releases p2 from Alpha's active roster
- **THEN** Alpha's authoritative GameState excludes p2 from active tanks and future required player actions
- **THEN** Alpha keeps status playing
- **THEN** authoritative tick advancement continues for p1 and p3
- **THEN** p1 and p3 receive server:room-state reflecting the current active roster

#### Scenario: Active player disconnect makes two-player match non-playable

- **WHEN** room Alpha has status playing with active player slots p1 and p2
- **WHEN** the socket assigned to p1 disconnects
- **THEN** the server releases p1 from Alpha's active roster
- **THEN** the server stops authoritative tick advancement for Alpha
- **THEN** Alpha room status becomes abandoned when p2 remains connected
- **THEN** p2 receives server:room-state reflecting the abandoned room state and current membership

#### Scenario: Pending player disconnect removes reservation

- **WHEN** room Alpha has status playing and Carol is pending-player with reservedPlayerId p3
- **WHEN** Carol disconnects
- **THEN** the server removes Carol from pendingPlayers
- **THEN** reservedPlayerId p3 becomes available for a later pending joiner when capacity remains open
- **THEN** active player slots and the authoritative GameState remain unchanged
- **THEN** gameplay timers continue when the room is otherwise playable

#### Scenario: Spectator disconnect leaves gameplay unchanged

- **WHEN** room Alpha has status playing and spectator Eve is connected
- **WHEN** Eve disconnects
- **THEN** the server removes Eve from Alpha spectator records
- **THEN** active player slots and pending reservations remain unchanged
- **THEN** the authoritative GameState for Alpha remains unchanged
- **THEN** gameplay timers continue when the room is otherwise playable

#### Scenario: Browser page exit reaches room disconnect cleanup

- **WHEN** a browser has joined room Alpha as active player, pending player, or spectator
- **WHEN** the browser dispatches pagehide or beforeunload and the room connection disconnects
- **THEN** the server processes that socket through the normal disconnect cleanup path
- **THEN** player slot, pending reservation, or spectator membership owned by that socket is released
- **THEN** repeated lifecycle events do not leave duplicate room records

#### Scenario: Empty room releases resources

- **WHEN** every active player, pending player, and spectator in room Alpha has disconnected or timed out
- **THEN** the server stops any active loop for room Alpha
- **THEN** the server removes room Alpha from the active room registry or marks it eligible for immediate cleanup
- **THEN** later room ticks do not broadcast state for room Alpha
- **THEN** a later join for room Alpha starts from fresh room state rather than inheriting disconnected player, pending player, or spectator data

---
### Requirement: Gameplay Room Leave Cleanup

The room game loop SHALL handle explicit leave requests from clients already joined to a playing room with the same ownership cleanup semantics as socket disconnect for the leaving role. Active player leave MUST release the assigned player slot, clear any active New Session request, remove the player from future required ready, map-vote, New Session, and match-result participation, and continue authoritative gameplay when at least two active players remain. Active player leave MUST stop authoritative tick advancement and transition the room to abandoned when fewer than two active players remain and another room client remains connected. Pending-player and spectator leave MUST remove only the leaving pending reservation or spectator record and MUST NOT mutate active player slots, GameState, scores, ready state, map votes, or match result.

#### Scenario: Active player leaves a playable multiplayer room

- **WHEN** room Alpha has status playing with active player slots p1, p2, and p3
- **WHEN** p2 explicitly leaves room Alpha through client:leave-room
- **THEN** the server releases p2 from Alpha
- **THEN** the server clears any active New Session request for Alpha
- **THEN** Alpha's authoritative GameState excludes p2 from active tanks and future required player actions
- **THEN** Alpha room status remains playing
- **THEN** authoritative tick advancement continues for p1 and p3
- **THEN** p1 and p3 receive server:room-state reflecting the current active roster

#### Scenario: Active player leaves a two-player room

- **WHEN** room Alpha has status playing with active player slots p1 and p2
- **WHEN** p1 explicitly leaves room Alpha through client:leave-room
- **THEN** the server releases p1 from Alpha
- **THEN** the server clears any active New Session request for Alpha
- **THEN** the server stops authoritative tick advancement for Alpha
- **THEN** Alpha room status becomes abandoned when p2 remains connected
- **THEN** p2 receives server:room-state reflecting abandoned status and current membership

#### Scenario: Hoster leave after gameplay start follows active player semantics

- **WHEN** room Alpha was created by Alice as hoster and has already started gameplay
- **WHEN** Alice explicitly leaves Alpha through client:leave-room or disconnects
- **THEN** the server treats Alice as the leaving active player slot owner
- **THEN** the server does not apply staging room close semantics to Alpha
- **THEN** remaining room clients receive continued playing state when at least two active players remain
- **THEN** remaining room clients receive abandoned room state only when fewer than two active players remain

#### Scenario: Pending player leaves a playing room

- **WHEN** room Alpha has status playing and Carol is pending-player with reservedPlayerId p3
- **WHEN** Carol explicitly leaves Alpha through client:leave-room
- **THEN** the server removes Carol from pendingPlayers
- **THEN** reservedPlayerId p3 becomes available for a later pending joiner while capacity remains open
- **THEN** active player slots and the authoritative GameState remain unchanged
- **THEN** gameplay timers continue when Alpha is otherwise playable

#### Scenario: Spectator leaves a playing room

- **WHEN** room Alpha has status playing and Eve is a spectator
- **WHEN** Eve explicitly leaves Alpha through client:leave-room
- **THEN** the server removes Eve from spectators
- **THEN** active player slots, pending reservations, and the authoritative GameState remain unchanged
- **THEN** gameplay timers continue when Alpha is otherwise playable

#### Scenario: Leave and disconnect produce matching cleanup outcomes

- **WHEN** a room client owns an active player slot, pending reservation, or spectator record in room Alpha
- **WHEN** that client either emits client:leave-room or reaches Socket.IO disconnect cleanup
- **THEN** the released server-owned room membership matches the client's role
- **THEN** repeated leave and disconnect processing does not leave duplicate room records

##### Example: playing room leave outcomes

| Leaving role | Remaining active players | Room status effect | Membership effect | GameState effect |
| ------------ | ------------------------ | ------------------ | ----------------- | ---------------- |
| active player | 2 or more | playing continues | assigned player slot released | departed tank removed from active roster |
| active player | fewer than 2 | abandoned when any room client remains | assigned player slot released | no further ticks |
| pending-player | unchanged active roster | unchanged when active room remains playable | pending reservation removed | unchanged |
| spectator | unchanged active roster | unchanged when active room remains playable | spectator record removed | unchanged |
