## MODIFIED Requirements

### Requirement: Lobby Room Creation And Room List

The lobby SHALL expose a Create Room action. A created room MUST have a hoster, a capacity, and a staging status. Room capacity MUST be one of 4, 5, or 6, with 4 as the default capacity. The room list SHALL distinguish waiting rooms that accept participants from playing rooms that accept spectators.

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

- **WHEN** a room exists with status waiting and has open participant slots
- **THEN** lobby state includes that room in the room list
- **THEN** lobby clients can choose Join Room for that room as participants

#### Scenario: Lobby lists playing rooms for spectator join

- **WHEN** a room exists with status playing after gameplay has started
- **THEN** lobby state includes that room in the room list as an in-progress room
- **THEN** lobby clients can choose Join Room for that room as spectators
- **THEN** the room joined count remains the count of assigned player participants rather than spectator count

---
### Requirement: Room Staging Ready Gate

The room staging flow SHALL keep players in a preparation view until the room is full and all participants are ready. In Phase 5, a full ready room MUST hand off to multiplayer gameplay after reaching ready-to-start. Staging MUST NOT start gameplay for partial rooms, unsupported capacities, or rooms where at least one participant is not ready.

#### Scenario: Player joins an existing staging room

- **WHEN** player Bob joins Alice's room before it is full
- **THEN** Bob becomes a participant in that room staging record
- **THEN** all room participants receive room staging state with Bob included
- **THEN** lobby room list updates the joined count

#### Scenario: Full waiting room rejects participant join

- **WHEN** a room with capacity 4 already has four participants and gameplay has not started
- **WHEN** another player attempts to join that room as a participant
- **THEN** the server rejects the request with a room-full error
- **THEN** the existing participants remain unchanged

#### Scenario: Ready waits for all participants and capacity

- **WHEN** a room has capacity 4
- **WHEN** only three participants are present and all three are ready
- **THEN** room staging status remains waiting or preparing
- **THEN** gameplay does not start

#### Scenario: Full room with all participants ready starts gameplay

- **WHEN** a room has capacity 4
- **WHEN** four participants are present
- **WHEN** all four participants are ready
- **THEN** room staging status becomes ready-to-start
- **THEN** the server broadcasts room staging state to all participants
- **THEN** the server starts Phase 5 multiplayer gameplay for that room
- **THEN** every participant receives room gameplay state for an assigned player slot

---
### Requirement: Visible Room Staging Preparation Page

The room staging UI SHALL present a preparation page for room participants until gameplay starts. The page MUST show room identity, capacity, participants, hoster marker, ready states, Ready action, Exit Room action, and hoster-only Kick actions for eligible non-ready participants. After the server starts gameplay, participants MUST transition from the staging page to the multiplayer gameplay view for the same room.

#### Scenario: Participant sees staging state

- **WHEN** a player is in room Alpha before gameplay starts
- **THEN** the browser displays room Alpha, current participant count, capacity, staging status, and every participant display name
- **THEN** the hoster is visibly marked
- **THEN** each participant is visibly marked as ready or waiting

#### Scenario: Ready gate reaches gameplay only when full

- **WHEN** room Alpha has capacity 4
- **WHEN** three participants are present and all three are ready
- **THEN** the visible staging status remains waiting
- **THEN** gameplay does not start
- **WHEN** a fourth participant joins and all four participants are ready
- **THEN** the visible staging status becomes ready-to-start
- **THEN** all four participants transition to the multiplayer gameplay view

#### Scenario: Ready action is idempotent in UI

- **WHEN** a participant marks ready before gameplay starts
- **THEN** the participant remains visible in the staging page until the room reaches gameplay
- **THEN** that participant's ready state is visible
- **THEN** the Ready action is disabled or visibly inert for that participant until the room changes

---
### Requirement: Independent Room Staging Screen

The room staging UI SHALL use a full-page preparation screen after a player creates or joins a waiting lobby room. The staging screen MUST NOT be embedded inside the lobby screen overlay. The staging screen MUST transition to the Phase 5 multiplayer gameplay view only after the room is full and all participants are ready.

#### Scenario: Creating room opens staging screen

- **WHEN** player Alice creates room Alpha with capacity 4
- **THEN** Alice transitions from the lobby screen to a full-page room staging screen for Alpha
- **THEN** the staging screen displays room name, staging status, current participant count, capacity, visible slots up to capacity, participant display names, hoster marker, ready or waiting states, Ready action, and Exit Room action

#### Scenario: Joining waiting room opens staging screen

- **WHEN** player Bob joins room Alpha from the lobby room list while Alpha status is waiting
- **THEN** Bob transitions from the lobby screen to a full-page room staging screen for Alpha
- **THEN** Bob sees Alice and Bob in the participant area
- **THEN** empty capacity slots remain visible until the room is full

#### Scenario: Staging notifications return player to lobby

- **WHEN** a participant exits a staging room, is kicked, or receives a room closed notification before gameplay starts
- **THEN** that participant returns to the full-page lobby screen
- **THEN** the relevant notification is visible on the lobby screen
- **THEN** the gameplay canvas remains hidden unless the player chooses Local Practice or enters Phase 5 gameplay from a ready room

#### Scenario: Ready-to-start transitions to gameplay

- **WHEN** a room is full and all participants are ready
- **THEN** the staging screen displays ready-to-start status until the gameplay room state arrives
- **THEN** every participant transitions to the multiplayer gameplay view for that room
- **THEN** the multiplayer gameplay view renders the server-controlled GameState rather than local practice state

## ADDED Requirements

### Requirement: Lobby Spectator Entry For In-Progress Rooms

The lobby SHALL allow players to join an in-progress gameplay room as spectators. Spectator entry MUST NOT change room capacity, participant order, hoster identity, ready state, active player slots, or current GameState.

#### Scenario: Player joins playing room from lobby

- **WHEN** room Alpha appears in the lobby list with status playing
- **WHEN** Eve chooses Join Room for Alpha
- **THEN** Eve enters room Alpha as a spectator
- **THEN** Eve does not appear as a staging participant
- **THEN** Eve does not receive a player slot
- **THEN** Eve receives multiplayer room state updates for Alpha

#### Scenario: Player panel distinguishes spectators

- **WHEN** lobby state contains Alice as an active player in room Alpha and Eve as a spectator in room Alpha
- **THEN** the Server Players panel or gameplay room panel distinguishes Alice from Eve by status
- **THEN** player totals are derived from lobby and room records rather than diagnostic socket count

#### Scenario: Spectator leaves in-progress room

- **WHEN** Eve is spectating room Alpha
- **WHEN** Eve chooses Exit Room or disconnects
- **THEN** Eve returns to lobby or is removed from server presence according to the disconnect path
- **THEN** Alpha active player slots, scores, and GameState remain unchanged
