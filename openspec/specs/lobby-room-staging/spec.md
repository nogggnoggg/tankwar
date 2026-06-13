# lobby-room-staging Specification

## Purpose

This spec defines Phase 4 lobby and room staging behavior for TankWar. It covers realtime display names, lobby presence, lobby chat, explicit room creation with 4/5/6-player capacities, visible room lists, preparation-stage ready flow, Exit Room, hoster kick, room close notifications, and the boundary that Phase 4 stops at ready-to-start staging without starting 4-6 player gameplay.

## Requirements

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


<!-- @trace
source: fix-multiplayer-disconnect-continue-room-cleanup
updated: 2026-06-12
code:
  - server/lobby.ts
  - src/App.tsx
  - server/rooms.ts
  - src/realtime/roomClient.ts
  - server/gameLoop.ts
  - src/realtime/lobbyClient.ts
tests:
  - src/realtime/__tests__/lobbyClient.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - server/__tests__/lobbyStaging.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - server/__tests__/roomGameLoop.test.ts
-->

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
### Requirement: Lobby Room Staging Verification

The project SHALL include automated verification for lobby profile, chat, room creation, room staging, ready gate, kick, exit, room close, and disconnect cleanup behavior.

#### Scenario: Automated lobby staging tests use multiple Socket.IO clients

- **WHEN** the realtime server tests run
- **THEN** tests verify display name updates, lobby chat broadcast, room creation, capacity validation, room list updates, join room, ready gate, hoster kick, non-hoster exit, hoster close, and staging disconnect cleanup

#### Scenario: Browser smoke verifies lobby staging flow

- **WHEN** the built app is served through the realtime server
- **WHEN** four browser clients use the lobby flow
- **THEN** clients can set names, create a four-player room, join from the room list, see room staging state, ready participants, and return to lobby when the hoster closes the room

---
### Requirement: Browser Lobby-First Multiplayer Entry

The served game UI SHALL expose lobby-first multiplayer entry as the primary multiplayer flow. A player MUST be able to reach lobby profile, lobby chat, Create Room, room list, and room staging controls without manually entering a pre-existing room id.

#### Scenario: Lobby surface is visible in served app

- **WHEN** the built app is served through the realtime server
- **THEN** the browser displays a lobby surface with player name input, lobby chat input, Create Room action, room capacity choice, and room list
- **THEN** diagnostic realtime socket status remains visually separate from lobby player and room information

#### Scenario: Frontend-only local play remains usable

- **WHEN** the React app runs without a reachable realtime server
- **THEN** local pre-match setup remains usable
- **THEN** local gameplay can start without an uncaught lobby runtime error
- **THEN** the unavailable lobby state does not block local-only play

---
### Requirement: Visible Lobby Room Creation And Join Flow

The lobby UI SHALL let players set display names, chat, create 4/5/6-player staging rooms, and join rooms from a visible room list. The room list MUST reflect server lobby state rather than diagnostic socket-count data.

#### Scenario: Player sets name and chats from lobby

- **WHEN** player `Alice` submits display name `Alice`
- **WHEN** Alice sends lobby chat text `ready?`
- **THEN** lobby state identifies Alice by display name
- **THEN** the visible lobby chat history shows `Alice: ready?`

#### Scenario: Player creates a four-player room from lobby

- **WHEN** Alice creates room `Alpha` with capacity `4`
- **THEN** Alice enters the room staging page for `Alpha`
- **THEN** the lobby room list visible to other lobby players includes `Alpha`, Alice as hoster, joined count `1`, capacity `4`, and waiting status

#### Scenario: Player joins from room list

- **WHEN** player `Bob` sees room `Alpha` in the lobby room list
- **WHEN** Bob chooses Join for `Alpha`
- **THEN** Bob enters the room staging page
- **THEN** Alice and Bob both see Bob in the room participants list
- **THEN** the room list joined count updates to `2`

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

---
### Requirement: Visible Exit Kick And Room Notifications

The room staging UI SHALL surface Exit Room, hoster kick, kicked notification, and room closed notification. Notifications MUST return affected players to lobby state.

#### Scenario: Hoster kicks non-ready participant

- **WHEN** the hoster kicks non-ready participant `Bob`
- **THEN** Bob receives a visible kicked notification
- **THEN** Bob returns to the lobby
- **THEN** the room remains open for remaining participants
- **THEN** the visible room joined count decreases by one

#### Scenario: Non-hoster cannot kick participant

- **WHEN** non-hoster participant `Bob` attempts to kick participant `Carol`
- **THEN** Bob receives a visible lobby error or no Kick action is available to Bob
- **THEN** Carol remains in the room

#### Scenario: Non-hoster exits room

- **WHEN** non-hoster participant `Bob` chooses Exit Room
- **THEN** Bob returns to the lobby
- **THEN** room `Alpha` remains open for remaining participants
- **THEN** the visible room joined count decreases by one

#### Scenario: Hoster exits room

- **WHEN** hoster `Alice` chooses Exit Room
- **THEN** room `Alpha` closes
- **THEN** all affected participants receive a visible room closed notification
- **THEN** all affected participants return to the lobby
- **THEN** room `Alpha` is removed from the visible room list

---
### Requirement: Served Browser Lobby Flow Verification

The project SHALL verify the actual served browser lobby-first flow. Verification MUST cover visible UI state and MUST NOT rely only on low-level Socket.IO event tests.

#### Scenario: Four browser sessions complete Phase 4 staging flow

- **WHEN** the built app is served through the realtime server
- **WHEN** four browser sessions set display names
- **WHEN** one session creates a capacity `4` room from the lobby
- **WHEN** the other sessions join from the visible room list
- **THEN** all four sessions see the room staging preparation page
- **THEN** hoster kick of a non-ready participant is verified with a visible kicked notification
- **THEN** ready-to-start is verified after the room is full and all current participants are ready
- **THEN** hoster exit is verified with visible room closed notifications and lobby return

---
### Requirement: Independent Lobby Screen

The served game UI SHALL use the multiplayer lobby as the default player entry screen. The lobby screen MUST be a full-page player surface and MUST NOT appear as an overlay on top of the gameplay canvas, local match setup, HUD, or diagnostics.

#### Scenario: Served app opens to lobby screen

- **WHEN** the built app is served through the realtime server at the default URL
- **THEN** the browser displays a full-page multiplayer lobby screen
- **THEN** the lobby screen displays player name input, connection status, player count, room count, Create Room controls, capacity choices `4`, `5`, and `6`, open room list, lobby notifications, Local Practice action, and lobby chat
- **THEN** the gameplay canvas, local match setup panel, local HUD, and diagnostics panel are not visible behind the lobby

#### Scenario: Local practice remains reachable from lobby

- **WHEN** the player chooses Local Practice from the lobby screen
- **THEN** the browser transitions to the existing local pre-match setup flow
- **THEN** local play can start with existing rounds-per-map and starting-map controls
- **THEN** local gameplay remains independent from lobby room staging

#### Scenario: Diagnostics are hidden from normal player flow

- **WHEN** the built app is served through the realtime server at the default URL
- **THEN** realtime diagnostics, test message sending, and direct 1v1 room join controls are hidden from the player-facing lobby
- **WHEN** the built app is opened with query string `debug=1`
- **THEN** a development diagnostics panel is visible without replacing the player-facing lobby flow

---
### Requirement: Expanded Lobby Chat Panel

The lobby screen SHALL display lobby chat as a dedicated scrollable panel. The frontend MUST render the server-provided recent lobby chat history in message order and MUST NOT limit the visible history to only three messages.

#### Scenario: Lobby chat shows more than three messages

- **WHEN** the server lobby state contains five recent chat messages
- **THEN** the lobby chat panel displays all five messages in chronological order
- **THEN** the chat composer remains visible and usable

##### Example: five-message chat history

- **GIVEN** recent chat messages `A`, `B`, `C`, `D`, and `E` in that order
- **WHEN** the lobby screen renders the chat panel
- **THEN** the visible chat history order is `A`, `B`, `C`, `D`, `E`

#### Scenario: Lobby chat scrolls when history exceeds panel height

- **WHEN** the recent chat history exceeds the available chat panel height
- **THEN** the chat history area scrolls within the lobby screen
- **THEN** room creation controls and the chat composer keep stable positions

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

---
### Requirement: Lobby Server Player Presence Panel

The served lobby screen SHALL display a dedicated Server Players panel between the rooms area and the Lobby Chat panel on desktop layouts. The panel MUST derive player totals and player status from `ServerLobbyStatePayload.players`, MUST NOT derive those values from `server:client-count`, and MUST NOT require new server events or durable player storage for Phase 4.

#### Scenario: Desktop lobby shows room, player, and chat panels

- **WHEN** the built app is served through the realtime server at a desktop viewport
- **THEN** the lobby screen displays the rooms area, the Server Players panel, and the Lobby Chat panel as distinct lobby panels
- **THEN** the Server Players panel appears visually between the rooms area and the Lobby Chat panel
- **THEN** the rooms area remains a bounded column and does not consume the horizontal space reserved for Server Players and Lobby Chat

#### Scenario: Player counts use lobby player records

- **WHEN** lobby state contains three players named `Alice`, `Bob`, and `Carol`
- **WHEN** `Alice.inRoomId` is `null`, `Bob.inRoomId` is `alpha`, and `Carol.inRoomId` is `alpha`
- **THEN** the Server Players panel displays total players `3`
- **THEN** the Server Players panel displays lobby players `1`
- **THEN** the Server Players panel displays in-room players `2`
- **THEN** the counts remain independent from diagnostic Socket.IO socket count data

##### Example: status count derivation

| Player | `inRoomId` | Display bucket |
| ------ | ---------- | -------------- |
| Alice | `null` | Lobby |
| Bob | `alpha` | In Room |
| Carol | `alpha` | In Room |

#### Scenario: Player names are colored by lobby status

- **WHEN** the Server Players panel lists a player whose `inRoomId` is `null`
- **THEN** that player's display name uses the lobby/default white foreground treatment
- **WHEN** the Server Players panel lists a player whose `inRoomId` is not `null`
- **THEN** that player's display name uses a non-white accent foreground treatment
- **THEN** the accented treatment represents room or staging presence in Phase 4, not active 4-6 player gameplay

#### Scenario: Room list stays compact while player panel owns presence detail

- **WHEN** the lobby state contains two open rooms
- **THEN** the Open Rooms area displays each room as a compact content-height row
- **THEN** the room rows do not stretch vertically to fill unused panel height
- **THEN** lobby player presence details appear in the Server Players panel rather than inside the room rows

#### Scenario: Narrow layout preserves lobby order

- **WHEN** the lobby screen renders at a narrow viewport
- **THEN** the rooms area, Server Players panel, and Lobby Chat panel remain reachable without overlapping each other
- **THEN** the responsive order remains rooms area first, Server Players second, and Lobby Chat third

---
### Requirement: Lobby Chat Keyboard Submission

The lobby chat composer SHALL submit chat with the Enter key when the lobby connection is available and the current message contains non-whitespace text. Enter-key submission MUST use the same lobby chat send path as the Chat button. The composer MUST NOT submit while text input composition is active, and MUST NOT submit or clear the message when the current message is empty, whitespace-only, or the lobby connection is unavailable.

#### Scenario: Enter submits a sendable lobby chat message

- **WHEN** the lobby connection is available and player `Alice` types lobby chat text `ready?`
- **WHEN** Alice presses Enter while input composition is not active
- **THEN** the client submits `ready?` through the lobby chat send path
- **THEN** the lobby chat input is cleared

#### Scenario: Enter ignores empty or whitespace-only chat text

- **WHEN** the lobby connection is available and the lobby chat input contains only whitespace
- **WHEN** the player presses Enter while input composition is not active
- **THEN** the client does not submit a lobby chat message
- **THEN** the lobby chat input is not cleared by the Enter action

##### Example: whitespace message is not sendable

| Lobby available | Input text | Key | Composition active | Expected submit | Expected input after key |
| --------------- | ---------- | --- | ------------------ | --------------- | ------------------------ |
| yes | `"   "` | Enter | no | no | `"   "` |

#### Scenario: Enter does not submit while lobby is unavailable

- **WHEN** the lobby connection is unavailable and the lobby chat input contains `ready?`
- **WHEN** the player presses Enter while input composition is not active
- **THEN** the client does not submit a lobby chat message
- **THEN** the lobby chat input still contains `ready?`

#### Scenario: Enter respects input method composition

- **WHEN** the lobby connection is available and the player is composing text through an input method editor
- **WHEN** the player presses Enter to confirm the composition candidate
- **THEN** the client does not submit a lobby chat message
- **THEN** the lobby chat input remains available for continued editing

##### Example: composition Enter is not sendable

| Lobby available | Input text | Key | Composition active | Expected submit |
| --------------- | ---------- | --- | ------------------ | --------------- |
| yes | `"ni"` | Enter | yes | no |

---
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

---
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

<!-- @trace
source: fix-multiplayer-disconnect-continue-room-cleanup
updated: 2026-06-12
code:
  - server/lobby.ts
  - src/App.tsx
  - server/rooms.ts
  - src/realtime/roomClient.ts
  - server/gameLoop.ts
  - src/realtime/lobbyClient.ts
tests:
  - src/realtime/__tests__/lobbyClient.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - server/__tests__/lobbyStaging.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - server/__tests__/roomGameLoop.test.ts
-->

---
### Requirement: Lobby Room Starting Map Selection

The lobby SHALL let the room hoster choose a starting map from the validated map package catalog when creating a room. A created lobby room MUST store a server-accepted selectedStartingMapId from that catalog. Lobby room summaries and room staging state MUST expose the accepted selectedStartingMapId and map metadata so lobby clients, joining clients, and staging participants render the same starting map before gameplay starts. The starter map packages training-yard, crossfire, fortress-grid, and split-field MUST remain available, and valid additional package maps MUST be eligible starting maps.

#### Scenario: Hoster creates room with selected starting map

- **WHEN** Alice creates room Alpha with capacity 4 and selectedStartingMapId fortress-grid
- **THEN** the server validates fortress-grid against the server map package catalog
- **THEN** the server creates a room staging record for Alpha
- **THEN** Alpha setup stores fortress-grid as the server-accepted selectedStartingMapId
- **THEN** Alpha setup stores availableMapIds from the validated map package catalog
- **THEN** Alice becomes the room hoster and first room participant

#### Scenario: Room list displays selected starting map

- **WHEN** lobby state includes room Alpha with selectedStartingMapId split-field
- **THEN** the room summary payload exposes selectedStartingMapId split-field
- **THEN** the lobby room row displays the Split Field map identity from validated map metadata before another client joins
- **THEN** the room row still displays room name, hoster display name, joined count, capacity, and status

#### Scenario: Staging screen displays selected starting map

- **WHEN** Bob joins room Alpha before gameplay starts
- **THEN** Bob receives room staging state for Alpha
- **THEN** the staging payload exposes the same selectedStartingMapId accepted when Alpha was created
- **THEN** Bob's staging screen displays the selected map identity from validated map metadata before Bob marks Ready

#### Scenario: Additional package map is selectable

- **WHEN** the validated map package catalog includes desert-base
- **WHEN** Alice creates room Alpha with selectedStartingMapId desert-base
- **THEN** Alpha setup stores desert-base as the server-accepted selectedStartingMapId
- **THEN** lobby room summaries and staging state expose desert-base
- **THEN** clients render Desert Base metadata from the validated map catalog

#### Scenario: Unsupported create-room map falls back to default

- **WHEN** a client sends client:create-room with selectedStartingMapId unknown-map
- **THEN** the lobby server does not broadcast unknown-map in room summary or staging state
- **THEN** the created room uses the validated default map id as selectedStartingMapId
- **THEN** availableMapIds contains only map ids from the validated map package catalog
- **THEN** no unsupported map id reaches the later room gameplay setup handoff

##### Example: create-room selected map outcomes

| Incoming selectedStartingMapId | Accepted selectedStartingMapId | Room is created |
| ----------------------------- | ------------------------------ | --------------- |
| training-yard | training-yard | yes |
| crossfire | crossfire | yes |
| fortress-grid | fortress-grid | yes |
| split-field | split-field | yes |
| desert-base when package is valid | desert-base | yes |
| unknown-map | validated default map id | yes |

<!-- @trace
source: add-map-package-loader
updated: 2026-06-13
code:
  - src/game/types.ts
  - public/maps/catalog.json
  - server/matchRecords.ts
  - src/game/maps.ts
  - src/RecentMatchRecordsPanel.tsx
  - server/rooms.ts
  - src/App.tsx
  - public/maps/desert-base/map.json
  - src/game/mapPackageSchema.ts
  - public/maps/fortress-grid/map.json
  - public/maps/split-field/map.json
  - src/realtime/lobbyClient.ts
  - src/realtime/events.ts
  - src/realtime/roomClient.ts
  - src/game/render.ts
  - public/maps/crossfire/map.json
  - public/maps/training-yard/map.json
  - server/events.ts
  - src/styles.css
  - server/gameLoop.ts
  - server/realtime.ts
  - server/lobby.ts
tests:
  - src/game/__tests__/mapPackageSchema.test.ts
  - src/game/__tests__/mapVoting.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - src/realtime/__tests__/events.test.ts
  - server/__tests__/lobbyStaging.test.ts
  - server/__tests__/realtimeServer.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - src/realtime/__tests__/lobbyClient.test.ts
  - src/game/__tests__/render.test.ts
  - server/__tests__/roomGameLoop.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/game/__tests__/matchFlow.test.ts
-->

---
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

<!-- @trace
source: fix-production-url-and-stale-lobby-cleanup
updated: 2026-06-13
code:
  - dist-server/maps/split-field/map.json
  - public/maps/split-field/map.json
  - src/styles.css
  - public/maps/fortress-grid/map.json
  - src/App.tsx
  - zbpack.json
  - src/game/mapPackageSchema.ts
  - dist-server/maps/desert-base/map.json
  - public/maps/catalog.json
  - public/maps/desert-base/map.json
  - tsconfig.node.json
  - dist-server/maps/crossfire/map.json
  - dist-server/index.js
  - src/realtime/roomClient.ts
  - public/maps/training-yard/map.json
  - src/realtime/lobbyClient.ts
  - zeabur-persistent.template.yaml
  - scripts/zeabur-smoke.mjs
  - server/events.ts
  - package.json
  - vite.server.config.ts
  - AGENTS.md
  - src/realtime/events.ts
  - server/realtime.ts
  - dist-server/maps/fortress-grid/map.json
  - server/lobby.ts
  - vite.server.config.js
  - dist-server/maps/training-yard/map.json
  - public/maps/crossfire/map.json
  - src/game/maps.ts
  - src/game/types.ts
  - server/rooms.ts
  - dist-server/maps/catalog.json
  - vite.server.config.d.ts
  - docs/deployment/zeabur.md
  - CLAUDE.md
  - server/gameLoop.ts
  - src/RecentMatchRecordsPanel.tsx
  - src/game/render.ts
  - server/matchRecords.ts
tests:
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - server/__tests__/roomGameLoop.test.ts
  - src/game/__tests__/mapPackageSchema.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/game/__tests__/mapVoting.test.ts
  - src/realtime/__tests__/lobbyClient.test.ts
  - server/__tests__/lobbyStaging.test.ts
  - src/game/__tests__/matchFlow.test.ts
  - src/game/__tests__/render.test.ts
  - server/__tests__/realtimeServer.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/realtime/__tests__/events.test.ts
-->