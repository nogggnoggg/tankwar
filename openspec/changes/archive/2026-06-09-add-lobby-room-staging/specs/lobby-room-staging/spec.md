## ADDED Requirements

### Requirement: Player Profile And Lobby Presence

The lobby SHALL represent each connected multiplayer browser as a lobby player with a display name. Display names MUST be realtime session data and MUST NOT require account login or durable storage. Lobby player counts MUST be derived from lobby player records and MUST NOT use `server:client-count` socket-count data.

#### Scenario: Player sets a display name

- **WHEN** a connected browser submits display name `Alice`
- **THEN** the server records `Alice` as that session's display name
- **THEN** lobby state broadcasts identify that player by display name

#### Scenario: Empty display name is normalized

- **WHEN** a connected browser submits an empty display name
- **THEN** the server assigns a stable default display name for that session
- **THEN** the player remains visible in lobby state

#### Scenario: Lobby player count ignores diagnostic socket count

- **WHEN** lobby state is broadcast
- **THEN** the lobby player count is derived from lobby player records
- **THEN** `server:client-count` remains diagnostic Socket.IO socket-count data only

---
### Requirement: Lobby Chat

The lobby SHALL allow lobby players to send chat messages to other lobby players. Lobby chat events MUST use explicit lobby chat contracts and MUST NOT reuse `client:test-message` or `server:test-message` as production chat.

#### Scenario: Non-empty lobby chat is broadcast

- **WHEN** player `Alice` sends lobby chat text `ready?`
- **THEN** the server broadcasts a lobby chat message containing Alice's display name, message text, sender client id, and server timestamp
- **THEN** lobby clients display the message in the lobby chat history

#### Scenario: Empty lobby chat is rejected

- **WHEN** a player sends empty lobby chat text
- **THEN** the server does not broadcast a lobby chat message
- **THEN** the player's lobby connection remains active

---
### Requirement: Lobby Room Creation And Room List

The lobby SHALL expose a Create Room action. A created room MUST have a hoster, a capacity, and a staging status. Room capacity MUST be one of 4, 5, or 6, with 4 as the default capacity.

#### Scenario: Hoster creates a four-player room

- **WHEN** player `Alice` creates a room with capacity `4`
- **THEN** the server creates a room staging record
- **THEN** Alice becomes the room hoster
- **THEN** Alice is added as the first room participant
- **THEN** lobby room list broadcasts include the room id, room name or id, hoster display name, capacity `4`, joined count `1`, and staging status

#### Scenario: Unsupported room capacity is rejected

- **WHEN** a player creates a room with capacity `3`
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

#### Scenario: Lobby lists joinable rooms

- **WHEN** a room exists and has open participant slots
- **THEN** lobby state includes that room in the room list
- **THEN** lobby clients can choose Join Room for that room

---
### Requirement: Room Staging Ready Gate

The room staging flow SHALL keep players in a preparation view until the room is full and all participants are ready. Phase 4 staging MUST NOT start 4-6 player gameplay ticks or create a 4-6 player `GameState`.

#### Scenario: Player joins an existing staging room

- **WHEN** player `Bob` joins Alice's room before it is full
- **THEN** Bob becomes a participant in that room staging record
- **THEN** all room participants receive room staging state with Bob included
- **THEN** lobby room list updates the joined count

#### Scenario: Full room rejects another player

- **WHEN** a room with capacity `4` already has four participants
- **WHEN** another player attempts to join that room
- **THEN** the server rejects the request with a room-full error
- **THEN** the existing participants remain unchanged

#### Scenario: Ready waits for all participants and capacity

- **WHEN** a room has capacity `4`
- **WHEN** only three participants are present and all three are ready
- **THEN** room staging status remains waiting or preparing
- **THEN** gameplay does not start

#### Scenario: Full room with all participants ready reaches ready-to-start

- **WHEN** a room has capacity `4`
- **WHEN** four participants are present
- **WHEN** all four participants are ready
- **THEN** room staging status becomes ready-to-start
- **THEN** the server broadcasts room staging state to all participants
- **THEN** Phase 4 does not start gameplay ticks from that state

---
### Requirement: Room Exit Kick And Close

Room staging SHALL support Exit Room for every participant and Kick Player for the hoster. A non-hoster exit MUST preserve the room. A hoster exit MUST close the room and return all participants to lobby.

#### Scenario: Non-hoster exits room

- **WHEN** a non-hoster participant exits a staging room
- **THEN** the server removes that participant from the room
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
### Requirement: Lobby Room Staging Verification

The project SHALL include automated verification for lobby profile, chat, room creation, room staging, ready gate, kick, exit, room close, and disconnect cleanup behavior.

#### Scenario: Automated lobby staging tests use multiple Socket.IO clients

- **WHEN** the realtime server tests run
- **THEN** tests verify display name updates, lobby chat broadcast, room creation, capacity validation, room list updates, join room, ready gate, hoster kick, non-hoster exit, hoster close, and staging disconnect cleanup

#### Scenario: Browser smoke verifies lobby staging flow

- **WHEN** the built app is served through the realtime server
- **WHEN** four browser clients use the lobby flow
- **THEN** clients can set names, create a four-player room, join from the room list, see room staging state, ready participants, and return to lobby when the hoster closes the room
