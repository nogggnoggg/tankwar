## ADDED Requirements

### Requirement: Idempotent Production Room Role Cleanup

The room game loop SHALL process explicit leave, browser disconnect, Socket.IO timeout, and repeated cleanup delivery through an idempotent role cleanup path. Cleanup MUST remove only the records owned by the leaving or disconnected socket, MUST recompute active player, pending-player, spectator, ready, map-vote, New Session, and match-result thresholds from remaining records, and MUST delete a gameplay room when no active players, pending players, or spectators remain.

#### Scenario: Gameplay hoster leave uses active player semantics

- **WHEN** Alice created room Alpha as hoster before gameplay started
- **WHEN** Alpha is already a playing room with Alice as an active player
- **WHEN** Alice leaves through the visible Lobby action or disconnects
- **THEN** the server processes Alice through active player cleanup
- **THEN** the server does not apply staging hoster-close behavior to the playing room
- **THEN** the room continues if at least two active players remain after Alice is removed
- **THEN** the room becomes non-playable or is removed according to the remaining active, pending, and spectator records when fewer than two active players remain

#### Scenario: Repeated leave and disconnect cleanup is idempotent

- **WHEN** a socket emits leave-room for room Alpha
- **WHEN** the same socket later reaches Socket.IO disconnect cleanup for room Alpha
- **THEN** the first cleanup removes that socket's room role records
- **THEN** the second cleanup finds no remaining role records for that socket
- **THEN** room Alpha does not gain duplicate broadcasts, duplicate removed players, duplicate pending reservations, or stale spectator records

#### Scenario: Pending player cleanup preserves active gameplay

- **WHEN** Carol is a pending player in room Alpha with reserved player id p3
- **WHEN** Carol leaves, disconnects, or times out before promotion
- **THEN** the server removes Carol's pending reservation
- **THEN** p3 becomes available for a later pending-player join when capacity allows
- **THEN** active player slots, GameState, scores, ready state, map votes, and match records are unchanged by Carol's cleanup

#### Scenario: Spectator cleanup preserves active gameplay

- **WHEN** Eve is a spectator in room Alpha
- **WHEN** Eve leaves, disconnects, or times out
- **THEN** the server removes Eve from the spectator list
- **THEN** active player slots, pending reservations, GameState, scores, ready state, map votes, and match records are unchanged by Eve's cleanup

#### Scenario: Empty gameplay room is deleted

- **WHEN** cleanup removes the final active player, pending player, and spectator from room Alpha
- **THEN** the room registry no longer contains Alpha as an active gameplay room
- **THEN** the lobby room list no longer contains Alpha
- **THEN** a future room named Alpha starts with a new room record and no inherited GameState, ready state, map votes, participants, pending players, spectators, or match-ended payload
