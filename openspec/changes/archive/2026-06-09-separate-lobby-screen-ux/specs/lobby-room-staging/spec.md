## ADDED Requirements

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

### Requirement: Independent Room Staging Screen

The room staging UI SHALL use a full-page preparation screen after a player creates or joins a lobby room. The staging screen MUST NOT be embedded inside the lobby screen overlay and MUST NOT expose gameplay canvas controls until a later gameplay phase starts a match.

#### Scenario: Creating room opens staging screen

- **WHEN** player `Alice` creates room `Alpha` with capacity `4`
- **THEN** Alice transitions from the lobby screen to a full-page room staging screen for `Alpha`
- **THEN** the staging screen displays room name, staging status, current participant count, capacity, visible slots up to capacity, participant display names, hoster marker, ready or waiting states, Ready action, and Exit Room action

#### Scenario: Joining room opens staging screen

- **WHEN** player `Bob` joins room `Alpha` from the lobby room list
- **THEN** Bob transitions from the lobby screen to a full-page room staging screen for `Alpha`
- **THEN** Bob sees Alice and Bob in the participant area
- **THEN** empty capacity slots remain visible until the room is full

#### Scenario: Staging notifications return player to lobby

- **WHEN** a participant exits a staging room, is kicked, or receives a room closed notification
- **THEN** that participant returns to the full-page lobby screen
- **THEN** the relevant notification is visible on the lobby screen
- **THEN** the gameplay canvas remains hidden unless the player chooses Local Practice

#### Scenario: Ready-to-start remains Phase 4 boundary

- **WHEN** a room is full and all participants are ready
- **THEN** the staging screen displays ready-to-start status
- **THEN** Phase 4 does not start 4-6 player gameplay from that status
