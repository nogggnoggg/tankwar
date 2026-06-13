## MODIFIED Requirements

### Requirement: Lobby Room Creation And Room List

The lobby SHALL expose a Create Room action. A created room MUST have a hoster, a capacity, and a room status. Room capacity MUST be one of 4, 5, or 6, with 4 as the default capacity. Capacity MUST represent the maximum active player slots for the match, not the number of players required to start. The room list SHALL distinguish waiting rooms that accept staging participants, playing rooms that accept pending players while active plus pending occupancy is below capacity, and playing rooms that accept spectators after active plus pending occupancy reaches capacity. A gameplay room with no active players, pending players, or spectators MUST be removed from the lobby room list.

#### Scenario: Hoster creates a four-player room

- **WHEN** player Alice creates a room with capacity 4
- **THEN** the server creates a room staging record
- **THEN** Alice becomes the room hoster
- **THEN** Alice is added as the first room participant
- **THEN** lobby room list broadcasts include the room id, room name or id, hoster display name, capacity 4, joined count 1, and staging status

#### Scenario: Unsupported room capacity is rejected

- **WHEN** a player creates a room with capacity 3
- **THEN** the server rejects the request with an invalid-payload error
- **THEN** no room staging record is created for that request

##### Example: capacity support

| Requested capacity | Expected result |
| ------------------ | --------------- |
| 4 | room created |
| 5 | room created |
| 6 | room created |
| 2 | invalid-payload |
| 7 | invalid-payload |

#### Scenario: Lobby lists waiting rooms for participant join

- **WHEN** a room exists with status waiting and has open staging participant slots
- **THEN** lobby state includes that room in the room list
- **THEN** lobby clients can choose Join Room for that room as staging participants

#### Scenario: Lobby lists playing room with open capacity for pending join

- **WHEN** room Alpha has capacity 4 and is already playing with active players p1 and p2
- **WHEN** Alpha has no pending reservations
- **THEN** lobby state includes Alpha as an in-progress room with open player capacity
- **THEN** a lobby client choosing Join Room for Alpha enters pending-player state rather than pure spectator state

#### Scenario: Lobby updates playing room occupancy after active player leaves

- **WHEN** room Alpha has capacity 4 and is already playing with active players p1, p2, and p3
- **WHEN** p2 leaves or disconnects
- **THEN** lobby state keeps Alpha in the room list because p1 and p3 remain active
- **THEN** Alpha joined count is derived from current active players plus pending reservations
- **THEN** a later lobby client can join Alpha as a pending player while active plus pending occupancy remains below capacity

#### Scenario: Lobby lists capacity-filled playing room for spectator join

- **WHEN** room Alpha has capacity 4 and active plus pending occupancy equals 4
- **THEN** lobby state includes Alpha as an in-progress room that is full for player entry
- **THEN** a lobby client choosing Join Room for Alpha enters spectator state
- **THEN** spectator entry does not change Alpha capacity, active players, pending reservations, ready state, map votes, scores, or GameState

#### Scenario: Lobby removes empty gameplay room

- **WHEN** room Alpha is a gameplay room in the lobby room list
- **WHEN** every active player, pending player, and spectator has left or disconnected from Alpha
- **THEN** the next server:lobby-state payload excludes Alpha from rooms
- **THEN** lobby clients no longer see Alpha as joinable, spectatable, or in progress

---
### Requirement: Visible Lobby Return From Gameplay Room

The served browser UI SHALL let a client in multiplayer gameplay room mode return to the full lobby through the visible Lobby action. The Lobby action MUST use the existing client:leave-room contract for lobby-started rooms, clear local room-mode state for the leaving browser, keep the lobby socket available when the server remains reachable, and render the full lobby screen without stale room, staging, pending-player, spectator, match-ended, or abandoned gameplay controls. This requirement applies to active players, pending players, and spectators after gameplay has started.

#### Scenario: Active player returns to lobby from gameplay

- **WHEN** Alice is an active player in playing room Alpha through the lobby-started room flow
- **WHEN** Alice chooses the visible Lobby action in the gameplay HUD
- **THEN** Alice's browser emits client:leave-room for Alpha on the lobby room connection when that connection is connected
- **THEN** Alice's browser clears room-mode state for Alpha
- **THEN** Alice's browser renders the full lobby screen
- **THEN** Alice no longer sees Alpha gameplay HUD, room roster, Ready, Map Vote, New Session, pending-player, spectator, match-ended, or abandoned room controls for Alpha

#### Scenario: Pending player returns to lobby from gameplay view

- **WHEN** Carol is pending-player in playing room Alpha with reservedPlayerId p3
- **WHEN** Carol chooses the visible Lobby action
- **THEN** Carol's browser emits client:leave-room for Alpha when connected
- **THEN** Carol's browser returns to the full lobby screen
- **THEN** Carol no longer sees the pending-player label or reserved slot for Alpha

#### Scenario: Spectator returns to lobby from gameplay view

- **WHEN** Eve is a spectator in playing room Alpha
- **WHEN** Eve chooses the visible Lobby action
- **THEN** Eve's browser emits client:leave-room for Alpha when connected
- **THEN** Eve's browser returns to the full lobby screen
- **THEN** Eve no longer sees spectator controls or spectator labels for Alpha

#### Scenario: Continuing room state does not trap remaining clients

- **WHEN** Bob and Carol remain connected to room Alpha after another active player leaves or disconnects
- **WHEN** Bob and Carol receive server:room-state with roomStatus playing
- **THEN** each browser keeps the visible Lobby action usable
- **WHEN** Bob chooses Lobby
- **THEN** Bob's browser clears Alpha room-mode state and renders the full lobby screen
- **THEN** Carol remains in Alpha gameplay when at least two active players remain after Bob leaves

#### Scenario: Terminal room state does not trap remaining client

- **WHEN** Bob remains connected to room Alpha after another active player leaves or disconnects
- **WHEN** Bob receives server:room-state with roomStatus abandoned
- **THEN** Bob's browser keeps the visible Lobby action usable
- **WHEN** Bob chooses Lobby
- **THEN** Bob's browser clears Alpha room-mode state and renders the full lobby screen

#### Scenario: Staging hoster close remains limited to staging

- **WHEN** Alice is the hoster of room Alpha before gameplay starts
- **WHEN** Alice exits or disconnects from the staging screen
- **THEN** room Alpha closes and affected staging participants return to lobby with a room closed notification
- **WHEN** room Alpha has already started gameplay
- **THEN** Alice exiting or disconnecting from gameplay no longer uses staging hoster close behavior
