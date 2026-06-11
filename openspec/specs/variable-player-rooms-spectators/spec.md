# variable-player-rooms-spectators Specification

## Purpose

TBD - created by archiving change 'add-variable-player-rooms-spectators'. Update Purpose after archive.

## Requirements

### Requirement: Ready Staging Rooms Start Variable-Player Gameplay

A lobby room with capacity 4, 5, or 6 SHALL start server-authoritative gameplay when the room is full and every participant is ready. The gameplay roster MUST be derived from the staging participants in join order, assigning player ids p1 through p6 up to the room capacity. Gameplay start MUST use the staging room setup snapshot for rounds per map, selected starting map id, and available map ids.

#### Scenario: Four-player ready room starts gameplay

- **WHEN** room Alpha has capacity 4
- **WHEN** Alice, Bob, Carol, and Dana are participants in join order
- **WHEN** every participant is ready
- **THEN** the server starts gameplay for room Alpha
- **THEN** Alice is assigned p1, Bob is assigned p2, Carol is assigned p3, and Dana is assigned p4
- **THEN** every assigned player receives room state with status playing and the same authoritative GameState

#### Scenario: Supported capacities choose matching player slots

- **WHEN** a room starts gameplay from capacity 4, 5, or 6
- **THEN** the active player ids are the first N ids from p1, p2, p3, p4, p5, and p6 where N equals the room capacity
- **THEN** no player id outside that capacity is present in tanks, scores, inputs, ready voters, or map voters

##### Example: capacity to player ids

| Room capacity | Active player ids |
| ------------- | ----------------- |
| 4 | p1, p2, p3, p4 |
| 5 | p1, p2, p3, p4, p5 |
| 6 | p1, p2, p3, p4, p5, p6 |

#### Scenario: Gameplay start preserves setup snapshot

- **WHEN** a capacity 5 room reaches ready-to-start with roundsPerMap 5 and selectedStartingMapId crossfire
- **THEN** the initial gameplay state uses roundsPerMap 5
- **THEN** currentMapId is crossfire
- **THEN** round is 1 and mapCycle is 1
- **THEN** availableMapIds match the normalized setup snapshot accepted by the room

---
### Requirement: Multi-Player Game State Supports Four To Six Tanks

The multiplayer GameState SHALL support 4, 5, or 6 active tanks, scores, projectiles, spawn definitions, and player input maps while preserving the existing local 1v1 practice flow. Every local map MUST define spawn positions for p1 through p6. Rendering MUST draw every tank, score, active projectile, obstacle, and current round state from the authoritative GameState without mutating it.

#### Scenario: Local maps provide multiplayer spawns

- **WHEN** the map catalog is loaded
- **THEN** every map contains spawn definitions for p1, p2, p3, p4, p5, and p6
- **THEN** each spawn has a serializable position and rotation
- **THEN** capacity 4, 5, and 6 gameplay can create tanks from the same map definition without missing spawn data

#### Scenario: Server tick applies each active player's latest input

- **WHEN** a capacity 6 room is playing
- **WHEN** p1 through p6 each have a latest PlayerInput value
- **THEN** the next authoritative tick applies the latest input for p1 through p6
- **THEN** the broadcast GameState contains six tank records and six score records
- **THEN** the browser does not advance that room GameState locally

#### Scenario: Local practice remains two-player

- **WHEN** the user starts Local Practice without joining a multiplayer room
- **THEN** the browser uses the existing local p1 and p2 gameplay flow
- **THEN** same-window player two controls remain ArrowUp, ArrowDown, ArrowLeft, ArrowRight, and Enter
- **THEN** no multiplayer spectator role is required for local practice

---
### Requirement: Late Joiners Enter Spectator Mode

A client that joins a room after server-authoritative gameplay has started SHALL enter spectator mode. Spectators MUST receive room state and match-ended events for that room. Spectators MUST NOT occupy player slots, change room capacity, change ready state, submit gameplay input, submit map votes, or affect match results.

#### Scenario: Late join receives spectator role

- **WHEN** room Alpha is already playing with active player ids p1, p2, p3, and p4
- **WHEN** Eve joins room Alpha from the lobby room list or room join event
- **THEN** Eve receives server:room-joined with role spectator and playerId null
- **THEN** Eve receives subsequent server:room-state broadcasts for room Alpha
- **THEN** Alpha keeps active player ids p1, p2, p3, and p4 unchanged

#### Scenario: Spectator input is rejected

- **WHEN** Eve is a spectator in room Alpha
- **WHEN** Eve emits client:player-input, client:room-ready, or client:map-vote for room Alpha
- **THEN** the server rejects or ignores the command with a room error
- **THEN** the authoritative GameState, readyPlayerIds, map votes, and final scores remain unchanged by Eve's payload

#### Scenario: Spectator disconnect does not mutate gameplay

- **WHEN** Eve is a spectator in room Alpha
- **WHEN** Eve disconnects
- **THEN** the server removes Eve from the spectator list
- **THEN** active player slots and the authoritative GameState remain unchanged
- **THEN** gameplay timers continue according to the active player room state

---
### Requirement: Hit Players Spectate Until Round End

During a multiplayer playing round, a projectile hit SHALL eliminate the target player from active play for that round and move that player into round spectator state. The shooter MUST receive one score point for the hit. The round MUST continue while at least two active tanks remain. Eliminated players MUST be restored as active tanks when the next round or next map cycle starts.

#### Scenario: Hit player becomes round spectator

- **WHEN** p2 is hit by a projectile owned by p1 during a capacity 4 playing round
- **THEN** p1 score increases by 1
- **THEN** p2 tank is marked not alive for the current round
- **THEN** p2 roundStatus is spectating in room state
- **THEN** p1, p3, and p4 remain active if their tanks were alive before the hit
- **THEN** the room stays playing while at least two active tanks remain

#### Scenario: Eliminated player cannot affect active round

- **WHEN** p2 is spectating after being hit in the current round
- **WHEN** p2 sends PlayerInput before the round ends
- **THEN** the server ignores that input for movement and firing
- **THEN** p2 receives continued room state updates as a spectator
- **THEN** no projectile is created from p2 during that round

#### Scenario: Round reset restores eliminated players

- **WHEN** a multiplayer round ends after p1 is the last active tank
- **WHEN** the next same-map round or next map cycle starts
- **THEN** every original player slot for the room capacity has an alive tank
- **THEN** active player ids again match the room capacity
- **THEN** cumulative scores from prior hits are preserved

---
### Requirement: Multi-Player Round Flow And Match Result

A multiplayer round SHALL end when one active tank remains or no active tanks remain. A non-final round in the current map cycle SHALL wait for every assigned player slot to ready before the next same-map round starts. A completed map cycle SHALL end the match only when final scores have a unique leader. If the highest score is tied, the room MUST enter map voting and use assigned player slots as required voters. The match-ended payload MUST contain a ranked multi-player result shape.

#### Scenario: Last active tank wins the round

- **WHEN** capacity 5 room Alpha is playing round 2 of 3
- **WHEN** hits leave p4 as the only active tank
- **THEN** the authoritative GameState status becomes round-over
- **THEN** roundWinnerId is p4
- **THEN** the room stops advancing tank movement, reload timers, and projectiles until the next transition condition is met

#### Scenario: Non-final round waits for all player slots ready

- **WHEN** capacity 4 room Alpha is round-over on round 1 of 3
- **WHEN** only p1, p2, and p3 emit client:room-ready
- **THEN** the room remains round-over
- **WHEN** p4 emits client:room-ready
- **THEN** the server starts round 2 on the same map
- **THEN** all four player slots are active for the new round

#### Scenario: Tied top score enters map voting

- **WHEN** capacity 4 room Alpha completes the final round of a map cycle
- **WHEN** p1 and p3 are tied for highest score
- **THEN** the room does not emit server:match-ended
- **THEN** the authoritative GameState status becomes map-vote
- **THEN** required map voters are p1, p2, p3, and p4

#### Scenario: Unique score leader emits ranked result

- **WHEN** capacity 6 room Alpha completes the final round of a map cycle
- **WHEN** p5 has the unique highest final score
- **THEN** the server sets room status to ended
- **THEN** server:match-ended is emitted exactly once
- **THEN** the payload identifies winnerPlayerId p5
- **THEN** the payload includes finalScores for p1 through p6 and participant results ordered by score descending

##### Example: ranked result ordering

| Player | Final score | Expected placement |
| ------ | ----------- | ------------------ |
| p5 | 4 | 1 |
| p2 | 3 | 2 |
| p1 | 2 | 3 |
| p3 | 2 | 3 |
| p4 | 0 | 5 |
| p6 | 0 | 5 |

---
### Requirement: Browser Multiplayer Gameplay And Spectator Views

The served browser UI SHALL transition room participants from staging into a multiplayer gameplay view after ready-to-start. The gameplay view MUST render the authoritative room GameState, show each player slot with display name, score, connected state, and active or spectating round status, and show late join spectators separately from player slots. The UI MUST preserve Local Practice as a separate reachable flow.

#### Scenario: Participants see gameplay after staging

- **WHEN** four browser sessions fill room Alpha and all mark ready
- **THEN** every participant leaves the staging view for room Alpha gameplay
- **THEN** every participant sees the same room id, current map, round, map cycle, and server-controlled canvas state
- **THEN** each participant sees their assigned player slot and display name

#### Scenario: Late spectator sees non-interactive gameplay

- **WHEN** Eve joins room Alpha after gameplay starts
- **THEN** Eve sees a spectator label for room Alpha
- **THEN** Eve sees the same server-controlled canvas and scoreboard as active players
- **THEN** gameplay input controls are disabled or visibly inert for Eve

#### Scenario: Hit player sees round spectator state

- **WHEN** p2 is hit during a multiplayer round
- **THEN** the p2 browser shows that p2 is spectating until the round ends
- **THEN** the p2 browser continues to receive room state and match result updates
- **THEN** p2 gameplay input no longer moves or fires during that round

---
### Requirement: Phase 5 Verification

The project SHALL verify variable-player rooms and spectators through automated tests, TypeScript build, and served-browser checks. Verification MUST cover capacity 4, capacity 5, capacity 6, late-join spectator assignment, spectator command rejection, hit-player spectating, round reset, map voting after tied map cycles, ranked match-ended payloads, local practice preservation, and responsive browser layout.

#### Scenario: Automated tests cover multiplayer contracts

- **WHEN** npm test runs
- **THEN** server tests verify ready-to-start gameplay for capacities 4, 5, and 6
- **THEN** server tests verify late join spectators, spectator command rejection, hit-player spectating, round reset, map voting voters, and match-ended payload ranking
- **THEN** frontend tests verify GameState cloning, rendering, and local practice behavior with the expanded player id model

#### Scenario: Build verifies shared contracts

- **WHEN** npm run build runs
- **THEN** TypeScript validates the expanded game types, shared realtime payloads, server room modules, lobby modules, browser room client, and React UI
- **THEN** Vite builds the served browser app successfully

#### Scenario: Served browser verifies Phase 5 flow

- **WHEN** the built app is served through the realtime server
- **WHEN** four browser sessions create, join, ready, and enter gameplay from the lobby flow
- **WHEN** a fifth browser joins after gameplay starts
- **THEN** the first four sessions show active player slots
- **THEN** the fifth session shows spectator mode
- **THEN** the canvas, scoreboard, room controls, and spectator information do not overlap on desktop or narrow viewports
