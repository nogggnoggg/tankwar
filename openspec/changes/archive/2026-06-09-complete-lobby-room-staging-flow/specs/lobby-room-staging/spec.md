## ADDED Requirements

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

### Requirement: Visible Room Staging Preparation Page

The room staging UI SHALL present a preparation page for room participants. The page MUST show room identity, capacity, participants, hoster marker, ready states, Ready action, Exit Room action, and hoster-only Kick actions for eligible non-ready participants.

#### Scenario: Participant sees staging state

- **WHEN** a player is in room `Alpha`
- **THEN** the browser displays room `Alpha`, current participant count, capacity, staging status, and every participant display name
- **THEN** the hoster is visibly marked
- **THEN** each participant is visibly marked as ready or waiting

#### Scenario: Ready gate reaches ready-to-start only when full

- **WHEN** room `Alpha` has capacity `4`
- **WHEN** three participants are present and all three are ready
- **THEN** the visible staging status remains waiting
- **THEN** gameplay does not start
- **WHEN** a fourth participant joins and all four participants are ready
- **THEN** the visible staging status becomes ready-to-start
- **THEN** Phase 4 still does not create 4-6 player gameplay state

#### Scenario: Ready action is idempotent in UI

- **WHEN** a participant marks ready
- **THEN** the participant remains visible in the staging page
- **THEN** that participant's ready state is visible
- **THEN** the Ready action is disabled or visibly inert for that participant until the room changes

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
