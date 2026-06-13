## ADDED Requirements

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

#### Scenario: Abandoned room state does not trap remaining client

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
