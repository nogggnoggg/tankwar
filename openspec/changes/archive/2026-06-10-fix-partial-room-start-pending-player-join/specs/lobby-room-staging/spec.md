## MODIFIED Requirements

### Requirement: Lobby Room Creation And Room List

The lobby SHALL expose a Create Room action. A created room MUST have a hoster, a capacity, and a room status. Room capacity MUST be one of 4, 5, or 6, with 4 as the default capacity. Capacity MUST represent the maximum active player slots for the match, not the number of players required to start. The room list SHALL distinguish waiting rooms that accept staging participants, playing rooms that accept pending players while active plus pending occupancy is below capacity, and playing rooms that accept spectators after active plus pending occupancy reaches capacity.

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

#### Scenario: Lobby lists capacity-filled playing room for spectator join

- **WHEN** room Alpha has capacity 4 and active plus pending occupancy equals 4
- **THEN** lobby state includes Alpha as an in-progress room that is full for player entry
- **THEN** a lobby client choosing Join Room for Alpha enters spectator state
- **THEN** spectator entry does not change Alpha capacity, active players, pending reservations, ready state, map votes, scores, or GameState

---
### Requirement: Room Staging Ready Gate

The room staging flow SHALL keep players in a preparation view until at least two current participants are present and every current participant is ready. Phase 5 staging MUST start multiplayer gameplay from that ready condition even when the room is below capacity. Capacity MUST remain available for later pending players until active plus pending occupancy reaches the configured capacity.

#### Scenario: Player joins an existing staging room

- **WHEN** player Bob joins Alice's waiting room before it reaches capacity
- **THEN** Bob becomes a participant in that room staging record
- **THEN** all room participants receive room staging state with Bob included
- **THEN** lobby room list updates the joined count

#### Scenario: Full waiting room rejects another staging participant

- **WHEN** a waiting room with capacity 4 already has four participants
- **WHEN** another player attempts to join that waiting room as a staging participant
- **THEN** the server rejects the request with a room-full error
- **THEN** the existing participants remain unchanged

#### Scenario: Single participant cannot start gameplay

- **WHEN** a room has capacity 4
- **WHEN** only Alice is present and Alice is ready
- **THEN** room staging status remains waiting or preparing
- **THEN** gameplay does not start

#### Scenario: Two ready participants start a capacity four room

- **WHEN** a room has capacity 4
- **WHEN** Alice and Bob are the only current participants
- **WHEN** Alice and Bob are both ready
- **THEN** room staging status becomes ready-to-start
- **THEN** the server broadcasts room staging state to current participants
- **THEN** the server starts Phase 5 multiplayer gameplay for Alice and Bob as active players
- **THEN** the remaining capacity 4 slots remain available for pending-player joins after gameplay starts

#### Scenario: Three ready participants start a capacity four room

- **WHEN** a room has capacity 4
- **WHEN** Alice, Bob, and Carol are the current participants
- **WHEN** Alice, Bob, and Carol are all ready
- **THEN** room staging status becomes ready-to-start
- **THEN** the server starts Phase 5 multiplayer gameplay with three active player slots
- **THEN** the fourth player slot remains available for pending-player join after gameplay starts

#### Scenario: Ready waits for every current participant

- **WHEN** a room has capacity 4
- **WHEN** Alice, Bob, and Carol are current participants
- **WHEN** only Alice and Bob are ready
- **THEN** room staging status remains waiting or preparing
- **THEN** gameplay does not start

---
### Requirement: Room Exit Kick And Close

Room staging SHALL support Exit Room for every participant and Kick Player for the hoster. A non-hoster exit MUST preserve the room for remaining participants and MUST return the exiting client to lobby state. A hoster exit MUST close the room and return all affected participants to lobby state.

#### Scenario: Non-hoster exits room

- **WHEN** a non-hoster participant exits a staging room
- **THEN** the server removes that participant from the room
- **THEN** the exiting client clears local staging state and returns to lobby state
- **THEN** the exiting client no longer sees Ready, Exit Room, Kick, or stale staging controls for that room
- **THEN** the room remains open for remaining participants
- **THEN** lobby room list updates the joined count

#### Scenario: Hoster exits room

- **WHEN** the room hoster exits a staging room
- **THEN** the server closes the room
- **THEN** every participant receives a room closed notification
- **THEN** the room is removed from the lobby room list
- **THEN** affected clients return to the lobby

#### Scenario: Hoster kicks a non-ready participant

- **WHEN** the hoster kicks a participant who is not ready
- **THEN** the kicked participant receives a kicked notification
- **THEN** the kicked participant returns to the lobby
- **THEN** the room remains open and its joined count decreases

#### Scenario: Hoster cannot kick a ready participant

- **WHEN** the hoster attempts to kick a ready participant
- **THEN** the server rejects the request with an invalid-room-state error
- **THEN** the participant remains in the room

#### Scenario: Non-hoster cannot kick participants

- **WHEN** a non-hoster participant attempts to kick another participant
- **THEN** the server rejects the request with a not-room-hoster error
- **THEN** the target participant remains in the room

#### Scenario: Disconnect follows exit semantics

- **WHEN** a non-hoster participant disconnects from a staging room
- **THEN** the server handles that disconnect as a non-hoster exit
- **WHEN** a hoster disconnects from a staging room
- **THEN** the server handles that disconnect as a hoster exit and closes the room

---
### Requirement: Visible Room Staging Preparation Page

The room staging UI SHALL present a preparation page for room participants until gameplay starts. The page MUST show room identity, capacity, participants, hoster marker, ready states, Ready action, Exit Room action, and hoster-only Kick actions for eligible non-ready participants. After the server starts gameplay from at least two ready current participants, current participants MUST transition from the staging page to the multiplayer gameplay view for the same room.

#### Scenario: Participant sees staging state

- **WHEN** a player is in room Alpha before gameplay starts
- **THEN** the browser displays room Alpha, current participant count, capacity, staging status, and every participant display name
- **THEN** the hoster is visibly marked
- **THEN** each participant is visibly marked as ready or waiting
- **THEN** empty capacity slots remain visible until gameplay starts or the waiting room reaches capacity

#### Scenario: Ready gate reaches gameplay with partial capacity

- **WHEN** room Alpha has capacity 4
- **WHEN** Alice and Bob are the only current participants
- **WHEN** Alice and Bob are both ready
- **THEN** the visible staging status becomes ready-to-start until gameplay state arrives
- **THEN** Alice and Bob transition to the multiplayer gameplay view
- **THEN** the UI does not wait for empty p3 or p4 staging slots before gameplay begins

#### Scenario: Ready action is idempotent in UI

- **WHEN** a participant marks ready before gameplay starts
- **THEN** the participant remains visible in the staging page until the room reaches gameplay
- **THEN** that participant's ready state is visible
- **THEN** the Ready action is disabled or visibly inert for that participant until the room changes

#### Scenario: Non-hoster exit clears visible staging page

- **WHEN** non-hoster participant Bob chooses Exit Room from the staging page
- **THEN** Bob returns to the lobby screen
- **THEN** Bob no longer sees room Alpha staging status or room Alpha Ready controls
- **THEN** room Alpha remains visible to eligible lobby clients when it still has joinable capacity

## ADDED Requirements

### Requirement: Lobby Pending And Spectator Entry For Playing Rooms

The lobby SHALL allow clients to join in-progress rooms with different roles based on remaining capacity. A playing room with active plus pending occupancy below capacity SHALL accept the next joiner as a pending player. A playing room with active plus pending occupancy equal to capacity SHALL accept the next joiner as a spectator. Pending players and spectators MUST NOT appear as waiting-room staging participants.

#### Scenario: Third player joins playing capacity four room as pending

- **WHEN** room Alpha has capacity 4 and is playing with active players Alice and Bob
- **WHEN** Carol joins Alpha from the lobby room list
- **THEN** Carol receives pending-player room entry
- **THEN** Carol does not appear in waiting-room staging participants
- **THEN** Alpha active player slots remain p1 and p2 until the next round or map-cycle start

#### Scenario: Fifth client joins capacity four room as spectator

- **WHEN** room Alpha has capacity 4 and active plus pending occupancy equals 4
- **WHEN** Eve joins Alpha from the lobby room list
- **THEN** Eve receives spectator room entry
- **THEN** Eve does not receive a reserved player slot
- **THEN** Alpha active players, pending reservations, scores, ready state, map votes, and GameState remain unchanged by Eve's entry

#### Scenario: Pending and spectator statuses are visible

- **WHEN** lobby state or room state contains Carol as pending player and Eve as spectator in room Alpha
- **THEN** the served browser distinguishes Carol from Eve by status
- **THEN** player-capacity occupancy is derived from active players plus pending reservations
- **THEN** spectator count is displayed separately when spectator count is surfaced

---
### Requirement: Lobby Partial Start And Exit Verification

The project SHALL verify partial room start, pending entry from the lobby, over-capacity spectator entry, and non-hoster exit state cleanup through automated tests and served-browser checks.

#### Scenario: Automated lobby tests cover partial start and exit cleanup

- **WHEN** the realtime server tests run
- **THEN** tests verify that a capacity 4 room with two ready current participants starts gameplay
- **THEN** tests verify that a third joiner during gameplay enters pending-player state
- **THEN** tests verify that a fifth joiner after capacity occupancy reaches 4 enters spectator state
- **THEN** tests verify that a non-hoster Exit Room returns that client to lobby state without stale staging state

#### Scenario: Served browser verifies partial start flow

- **WHEN** the built app is served through the realtime server
- **WHEN** two browser sessions create and ready in a capacity 4 room
- **THEN** both sessions transition from staging to gameplay
- **WHEN** a third browser joins the same in-progress room
- **THEN** the third browser shows pending-player state until the next round starts
- **WHEN** a non-hoster exits a waiting room in a separate staging check
- **THEN** that browser returns to the lobby screen and can use lobby controls
