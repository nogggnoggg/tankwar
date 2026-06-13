## ADDED Requirements

### Requirement: Gameplay Room Leave Cleanup

The room game loop SHALL handle explicit leave requests from clients already joined to a playing room with the same ownership cleanup semantics as socket disconnect for the leaving role. Active player leave MUST release the assigned player slot, clear any active New Session request, stop authoritative tick advancement for that room, transition the room status to abandoned when another active player, pending player, or spectator remains connected, and broadcast server:room-state to remaining room clients. Pending-player and spectator leave MUST remove only the leaving pending reservation or spectator record and MUST NOT mutate active player slots, GameState, scores, ready state, map votes, or match result.

#### Scenario: Active player leaves a playing room

- **WHEN** room Alpha has status playing with active player slots p1 and p2
- **WHEN** p1 explicitly leaves room Alpha through client:leave-room
- **THEN** the server releases p1 from Alpha
- **THEN** the server clears any active New Session request for Alpha
- **THEN** the server stops authoritative tick advancement for Alpha
- **THEN** Alpha room status becomes abandoned
- **THEN** p2 and any pending players or spectators in Alpha receive server:room-state reflecting abandoned status and current membership

#### Scenario: Hoster leave after gameplay start follows active player semantics

- **WHEN** room Alpha was created by Alice as hoster and has already started gameplay
- **WHEN** Alice explicitly leaves Alpha through client:leave-room or disconnects
- **THEN** the server treats Alice as the leaving active player slot owner
- **THEN** the server does not apply staging room close semantics to Alpha
- **THEN** remaining room clients receive abandoned room state rather than only server:room-closed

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

| Leaving role | Room status effect | Membership effect | GameState effect |
| ------------ | ------------------ | ----------------- | ---------------- |
| active player | abandoned when any room client remains | assigned player slot released | unchanged snapshot, no further ticks |
| pending-player | unchanged when active room remains playable | pending reservation removed | unchanged |
| spectator | unchanged when active room remains playable | spectator record removed | unchanged |
