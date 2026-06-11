## ADDED Requirements

### Requirement: Local Map-Cycle Setup

The frontend-game capability SHALL start local play in pre-match setup before gameplay simulation begins. The setup flow MUST let the user choose rounds per map from 3, 5, or 7. The selected value MUST be stored in a serializable MatchConfig value as roundsPerMap.

#### Scenario: Pre-match setup gates simulation

- **WHEN** the local app first loads or the user starts a new local session
- **THEN** the game status is pre-match
- **THEN** tank movement, reload timers, and projectile movement do not advance
- **THEN** the user sees setup controls for choosing rounds per map before starting play

#### Scenario: Supported rounds per map creates match config

- **WHEN** the user chooses 5 rounds per map and starts play
- **THEN** the next GameState has status playing
- **THEN** MatchConfig contains roundsPerMap equal to 5
- **THEN** the first map cycle starts at round 1 on the default local map

##### Example: supported rounds per map options

| User choice | MatchConfig roundsPerMap | Play starts |
| ----------- | ------------------------ | ----------- |
| 3 | 3 | yes |
| 5 | 5 | yes |
| 7 | 7 | yes |

#### Scenario: Invalid rounds per map does not start play

- **WHEN** a value outside 3, 5, or 7 is submitted as rounds per map
- **THEN** the game remains in pre-match setup
- **THEN** no gameplay simulation starts from that value

### Requirement: Local Map Catalog

The frontend-game capability SHALL define local maps through serializable MapDefinition values. Each MapDefinition MUST include mapId, name, difficulty, arena dimensions, spawn definitions, and blocking obstacles. The local catalog MUST contain at least two maps: training-yard and crossfire.

#### Scenario: Existing map is available as training-yard

- **WHEN** the local map catalog is loaded
- **THEN** it contains a map with mapId training-yard
- **THEN** training-yard contains the arena dimensions, spawn positions, and blocking obstacles from the Phase 1 local map

#### Scenario: Second test map is available for voting

- **WHEN** the local map catalog is loaded
- **THEN** it contains a map with mapId crossfire
- **THEN** crossfire contains arena dimensions, spawn positions, and blocking obstacles that differ from training-yard

#### Scenario: Map definition is serializable

- **WHEN** a MapDefinition value is copied or serialized
- **THEN** the value contains only primitive values, arrays, and plain objects
- **THEN** the value contains no DOM, Canvas, React, function, or class instance references

### Requirement: Local Map Voting

The frontend-game capability SHALL support local map voting only after the current map cycle has completed all configured rounds per map. Each required voter MUST vote for one eligible map. The vote data shape MUST be expandable beyond two players and MUST NOT use p1-specific or p2-specific map vote fields. A completed vote MUST select the unique highest-voted map, or use an injected tie-breaker when more than one map is tied for highest votes.

#### Scenario: Voting waits for all required voters

- **WHEN** map voting has required voters p1 and p2
- **WHEN** only p1 has submitted an eligible map vote
- **THEN** map vote resolution remains pending
- **THEN** no next map cycle starts

#### Scenario: Unique highest vote selects map

- **WHEN** required voters p1, p2, and p3 vote with p1 choosing training-yard, p2 choosing crossfire, and p3 choosing crossfire
- **THEN** the selected map is crossfire
- **THEN** the tie-breaker is not used

#### Scenario: Tied highest votes use injected tie-breaker

- **WHEN** required voters p1 and p2 vote with p1 choosing training-yard and p2 choosing crossfire
- **WHEN** the injected tie-breaker chooses crossfire from the tied maps
- **THEN** the selected map is crossfire
- **THEN** the vote result is reproducible in automated tests

#### Scenario: Invalid vote does not complete voting

- **WHEN** an unknown voter id submits a vote or a required voter submits a map id outside the eligible map list
- **THEN** the vote is ignored or remains invalid for resolution
- **THEN** the map vote state remains pending until all required voters have valid eligible votes

##### Example: vote resolution cases

| Required voters | Votes | Tie-breaker choice | Expected result |
| ---------------- | ----- | ------------------ | --------------- |
| p1,p2 | p1=training-yard | not called | pending |
| p1,p2 | p1=training-yard, p2=training-yard | not called | training-yard |
| p1,p2 | p1=training-yard, p2=crossfire | crossfire | crossfire |
| p1,p2,p3 | p1=training-yard, p2=crossfire, p3=crossfire | not called | crossfire |

### Requirement: Local Map-Cycle Lifecycle Views

The frontend-game capability SHALL expose local UI states for pre-match setup, playing, round-over, and map-vote. The UI MUST show rounds per map, current round within the current map cycle, current map identity, current scores, round winner after a scored round, next-round controls before the map cycle is complete, and map voting controls after the map cycle is complete. Phase 1.5 SHALL NOT expose a local match-over state or final match winner.

#### Scenario: Non-final map-cycle round exposes next round

- **WHEN** a projectile hit scores during a playing round where the current round is less than roundsPerMap
- **THEN** the game status becomes round-over
- **THEN** gameplay simulation stops advancing
- **THEN** the UI shows the round winner and exposes a command to start the next round on the same current map

##### Example: next round before map vote

- **GIVEN** MatchConfig roundsPerMap is 3
- **GIVEN** the game is playing round 2 on training-yard with scores p1=1 and p2=0
- **WHEN** p2 scores a projectile hit
- **THEN** the game status becomes round-over
- **THEN** scores are p1=1 and p2=1
- **THEN** the next local action starts round 3 on training-yard without entering map-vote

#### Scenario: Final map-cycle round exposes map vote

- **WHEN** a projectile hit scores during a playing round where the current round equals roundsPerMap
- **THEN** the game status becomes round-over
- **THEN** gameplay simulation stops advancing
- **THEN** the UI shows the round winner and exposes a command to enter map-vote

##### Example: map vote after completed map cycle

- **GIVEN** MatchConfig roundsPerMap is 3
- **GIVEN** the game is playing round 3 on training-yard
- **WHEN** p1 scores a projectile hit
- **THEN** the game status becomes round-over
- **THEN** the map-vote command is available
- **THEN** no next round starts until map voting resolves

#### Scenario: Map vote starts next map cycle

- **WHEN** the game is in map-vote status and all required voters have submitted valid map votes
- **THEN** the selected map is applied to the next map cycle
- **THEN** tanks spawn from that map's spawn definitions
- **THEN** the round number resets to 1
- **THEN** cumulative scores are preserved
- **THEN** gameplay status becomes playing

## MODIFIED Requirements

### Requirement: Local Browser Game Shell

The frontend-game capability SHALL provide a Vite React TypeScript browser application for the local TankWar game. The application SHALL run without requiring a backend service. During playing status, the application MUST use a fullscreen gameplay-first shell where the Canvas playfield occupies the primary viewport area and persistent HUD or action controls do not reserve fixed layout bands above or below the playfield. Pre-match setup, round-over actions, and map-vote controls MUST appear as overlays or modal surfaces within the same shell.

#### Scenario: Local game starts in browser

- **WHEN** a developer installs dependencies and starts the frontend development command
- **THEN** the browser displays the TankWar game shell with the Canvas playfield and local setup overlay
- **THEN** no HTTP API server or Socket.IO server is required for play

#### Scenario: Playing view prioritizes the Canvas

- **WHEN** the game status is playing on a desktop or narrow viewport
- **THEN** the Canvas playfield occupies the dominant visible area of the viewport
- **THEN** score, round, map, and status information are visible through overlay HUD elements
- **THEN** persistent setup, vote, or controls panels do not reduce the Canvas height through normal document flow

#### Scenario: Static production build completes

- **WHEN** the frontend build command runs
- **THEN** TypeScript checking and Vite bundling complete successfully
- **THEN** the generated frontend assets contain the React app and local game modules

### Requirement: Stable Local Game Contracts

The frontend-game capability SHALL define serializable TypeScript contracts for local input, map-cycle setup, map definitions, map voting, and game state. PlayerInput MUST represent movement, turning, and fire intent with primitive values. MatchConfig MUST represent roundsPerMap. MapDefinition MUST represent a playable local map. MapVoteState MUST represent eligible maps, voter ids, submitted votes, and selected map identity. GameState MUST contain arena dimensions, two tank states, projectile states, obstacle states, score values, round number within the current map cycle, game status, current map identity, map-cycle identity, match config, and map vote state when voting is active. Phase 1.5 GameState MUST NOT require a final match winner for local gameplay.

#### Scenario: Player input is serializable

- **WHEN** keyboard state is sampled for a player
- **THEN** the resulting PlayerInput contains only primitive fields for moveForward, moveBackward, turnLeft, turnRight, and fire intent
- **THEN** the PlayerInput value can be copied or serialized without DOM, Canvas, React, or browser event references

#### Scenario: Map-cycle contracts are serializable

- **WHEN** MatchConfig, MapDefinition, MapVoteState, or GameState values are copied or serialized
- **THEN** each value contains only primitive values, arrays, and plain objects
- **THEN** each value can be transported later by Socket.IO without DOM, Canvas, React, browser event, or function references

#### Scenario: Renderer consumes complete game state

- **WHEN** the render module receives a GameState value during a playing round
- **THEN** the value contains all data needed to draw the arena, obstacles, both tanks, projectiles, scores, current round, current map identity, map-cycle identity, and game status
- **THEN** the render module does not need to read keyboard state, React component state, map catalog module state, or collision module state

##### Example: required contract data

| Contract | Required data |
| -------- | ------------- |
| PlayerInput | moveForward, moveBackward, turnLeft, turnRight, fire |
| MatchConfig | roundsPerMap |
| MapDefinition | mapId, name, difficulty, arena, spawns, obstacles |
| MapVoteState | eligibleMapIds, requiredVoterIds, votes, selectedMapId |
| GameState arena | width, height |
| GameState tank | playerId, position, rotation, alive state, reload timer |
| GameState projectile | projectileId, ownerId, position, velocity, active state |
| GameState obstacle | obstacleId, position, size |
| GameState map-cycle | scores, round number, mapCycle, status, currentMapId, matchConfig, roundWinnerId, mapVote |

### Requirement: Projectile Combat And Match Flow

The frontend-game capability SHALL support local projectile combat, score tracking, round-over pause, same-map next-round reset before a map cycle is complete, map voting after a map cycle is complete, and endless map-cycle continuation. A valid hit SHALL increment the shooter's cumulative score by one and end the current round. Phase 1.5 local update logic SHALL NOT complete a final match winner.

#### Scenario: Firing creates a projectile after reload

- **WHEN** a player's PlayerInput has fire intent and that player's tank reload timer is complete during playing status
- **THEN** the next GameState contains a new projectile owned by that player
- **THEN** the projectile starts at the firing tank's muzzle and travels along the tank rotation on later playing updates
- **THEN** the firing tank's reload timer prevents immediate repeated firing

#### Scenario: Projectile is removed by obstacle or arena exit

- **WHEN** a projectile overlaps a blocking obstacle or leaves the arena bounds during a playing update
- **THEN** the next GameState removes that projectile
- **THEN** no score changes from that projectile

#### Scenario: Projectile hit scores and enters round-over

- **WHEN** a projectile owned by one player overlaps the opposing player's tank during a playing round
- **THEN** the shooter's score increases by one
- **THEN** the GameState status becomes round-over
- **THEN** roundWinnerId identifies the shooter
- **THEN** tanks, reload timers, and projectiles stop advancing until the user starts the next transition

#### Scenario: Next round keeps same map before map-cycle completion

- **WHEN** a round is over and the completed round number is less than MatchConfig roundsPerMap
- **THEN** the next transition starts round number plus one
- **THEN** currentMapId remains unchanged
- **THEN** tanks return to the current map's starting positions
- **THEN** all active projectiles are removed
- **THEN** cumulative scores are preserved
- **THEN** the GameState status becomes playing

#### Scenario: Completed map cycle enters map voting

- **WHEN** a round is over and the completed round number equals MatchConfig roundsPerMap
- **THEN** the next transition enters map-vote status
- **THEN** map voting uses the available map ids and required voter ids
- **THEN** no next map cycle starts until voting resolves

#### Scenario: Map vote starts the next map cycle

- **WHEN** map voting selects a map
- **THEN** selected map becomes currentMapId
- **THEN** round resets to 1
- **THEN** mapCycle increments by one
- **THEN** tanks return to the selected map's starting positions
- **THEN** all active projectiles are removed
- **THEN** cumulative scores are preserved
- **THEN** the GameState status becomes playing

#### Scenario: Local update flow does not produce match-over

- **WHEN** a projectile hit occurs on round equal to MatchConfig roundsPerMap
- **THEN** the next GameState status is round-over
- **THEN** no winner identity is produced
- **THEN** gameplay continues through map voting rather than match completion

### Requirement: Canvas Rendering From GameState

The frontend-game capability SHALL render the local game to HTML Canvas using GameState as the rendering source. Rendering MUST show the arena, blocking obstacles, both tanks, tank facing direction, active projectiles, scores, current round within the map cycle, current map identity, map-cycle identity, and game status. Rendering MUST NOT mutate GameState.

#### Scenario: Canvas shows current game state

- **WHEN** the render module receives a GameState during a playing round
- **THEN** the Canvas displays the arena, all blocking obstacles, both tanks with distinct visual identities, facing direction for each tank, all active projectiles, both cumulative scores, the current round number, the current map identity, and the map-cycle identity

#### Scenario: Canvas remains primary surface during overlays

- **WHEN** the React shell displays pre-match setup, round-over action, or map-vote controls
- **THEN** the Canvas remains the underlying game surface
- **THEN** the overlay does not change the GameState used for rendering

#### Scenario: Rendering does not mutate game state

- **WHEN** the render module draws a GameState to Canvas
- **THEN** the GameState value remains equivalent after rendering
- **THEN** simulation changes occur only through local transition helpers and update logic

### Requirement: Local Verification

The frontend-game capability SHALL include local verification for the Phase 1.5 game foundation. Automated tests MUST cover deterministic updates, movement blocking, projectile collision, rounds-per-map setup, non-playing status pauses, map catalog shape, map vote resolution, tie-breaker determinism, score changes, round-over, same-map next-round reset, map-cycle-complete voting, selected-map next-cycle reset, score preservation across map cycles, no match-over production, fullscreen layout build integration, and render no-mutation.

#### Scenario: Automated tests verify game rules and voting rules

- **WHEN** the frontend test command runs
- **THEN** tests verify deterministic updates, arena and obstacle blocking, projectile removal, score increment, round-over behavior, same-map next-round behavior before map-cycle completion, map vote pending behavior, unique highest vote resolution, tied highest vote resolution through an injected tie-breaker, selected map next-cycle reset, no match-over production, and non-playing status pause behavior

#### Scenario: Build verifies application integration

- **WHEN** the frontend build command runs after tests pass
- **THEN** the command verifies TypeScript compilation and Vite bundling for the React app, fullscreen gameplay shell, overlay setup UI, overlay map voting UI, map catalog, map voting helpers, map-cycle transition helpers, and game modules
