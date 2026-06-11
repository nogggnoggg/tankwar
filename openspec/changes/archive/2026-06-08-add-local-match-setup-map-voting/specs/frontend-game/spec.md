## ADDED Requirements

### Requirement: Local Match Setup

The frontend-game capability SHALL start a new local match in pre-match setup before gameplay simulation begins. The setup flow MUST let the user choose a fixed total round count from 3, 5, or 7 rounds. The selected value MUST be stored in a serializable MatchConfig value.

#### Scenario: Pre-match setup gates simulation

- **WHEN** the local app first loads or a user starts a new match
- **THEN** the match status is pre-match
- **THEN** tank movement, reload timers, and projectile movement do not advance
- **THEN** the user can choose one of the supported fixed round counts before starting play

#### Scenario: Supported round count creates match config

- **WHEN** the user chooses 5 rounds and starts the match
- **THEN** the next GameState has status playing
- **THEN** MatchConfig contains totalRounds equal to 5
- **THEN** the match starts at round 1 on the default local map

##### Example: supported round count options

| User choice | MatchConfig totalRounds | Match starts |
| ----------- | ----------------------- | ------------ |
| 3 | 3 | yes |
| 5 | 5 | yes |
| 7 | 7 | yes |

#### Scenario: Invalid round count does not start match

- **WHEN** a value outside 3, 5, or 7 is submitted as the total round count
- **THEN** the match remains in pre-match setup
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

The frontend-game capability SHALL support local map voting after each non-final round. Each required voter MUST vote for one eligible map. The vote data shape MUST be expandable beyond two players and MUST NOT use p1-specific or p2-specific map vote fields. A completed vote MUST select the unique highest-voted map, or use an injected tie-breaker when more than one map is tied for highest votes.

#### Scenario: Voting waits for all required voters

- **WHEN** map voting has required voters p1 and p2
- **WHEN** only p1 has submitted an eligible map vote
- **THEN** map vote resolution remains pending
- **THEN** no next round starts

#### Scenario: Unique highest vote selects map

- **WHEN** required voters p1, p2, and p3 vote with p1 choosing training-yard, p2 choosing crossfire, and p3 choosing crossfire
- **THEN** the selected map is crossfire
- **THEN** the tie-breaker is not used

#### Scenario: Tied highest votes use injected tie-breaker

- **WHEN** required voters p1 and p2 vote with p1 choosing training-yard and p2 choosing crossfire
- **WHEN** the injected tie-breaker chooses crossfire from the tied maps
- **THEN** the selected map is crossfire
- **THEN** the vote result is reproducible in automated tests

##### Example: vote resolution cases

| Required voters | Votes | Tie-breaker choice | Expected result |
| ---------------- | ----- | ------------------ | --------------- |
| p1,p2 | p1=training-yard | not called | pending |
| p1,p2 | p1=training-yard, p2=training-yard | not called | training-yard |
| p1,p2 | p1=training-yard, p2=crossfire | crossfire | crossfire |
| p1,p2,p3 | p1=training-yard, p2=crossfire, p3=crossfire | not called | crossfire |

### Requirement: Local Round Lifecycle Views

The frontend-game capability SHALL expose local UI states for pre-match setup, playing, round-over, map-vote, and match-over. The UI MUST show the selected total round count, current round progress, current map identity, current scores, round winner after a scored non-final round, map voting controls after round-over, and final match winner after the configured final round.

#### Scenario: Round-over pauses before map voting

- **WHEN** a projectile hit scores during a non-final round
- **THEN** the match status becomes round-over
- **THEN** gameplay simulation stops advancing
- **THEN** the UI shows the round winner and exposes a command to enter map voting

#### Scenario: Map vote starts next round

- **WHEN** the match is in map-vote status and all required voters have submitted valid map votes
- **THEN** the selected map is applied to the next round
- **THEN** tanks spawn from that map's spawn definitions
- **THEN** the next round starts with status playing

#### Scenario: Match-over exposes new match action

- **WHEN** the configured final round is complete
- **THEN** the UI shows the final match winner
- **THEN** gameplay simulation stops advancing
- **THEN** the UI exposes a local command to start a new pre-match setup

## MODIFIED Requirements

### Requirement: Stable Local Game Contracts

The frontend-game capability SHALL define serializable TypeScript contracts for local input, match setup, map definitions, map voting, and game state. PlayerInput MUST represent movement, turning, and fire intent with primitive values. MatchConfig MUST represent fixed total round count. MapDefinition MUST represent a playable local map. MapVoteState MUST represent eligible maps, voter ids, submitted votes, and selected map identity. GameState MUST contain arena dimensions, two tank states, projectile states, obstacle states, score values, round number, game status, current map identity, match config, map vote state when voting is active, and winner identity when a match is complete.

#### Scenario: Player input is serializable

- **WHEN** keyboard state is sampled for a player
- **THEN** the resulting PlayerInput contains only primitive fields for moveForward, moveBackward, turnLeft, turnRight, and fire intent
- **THEN** the PlayerInput value can be copied or serialized without DOM, Canvas, React, or browser event references

#### Scenario: Match setup and map voting contracts are serializable

- **WHEN** MatchConfig, MapDefinition, or MapVoteState values are copied or serialized
- **THEN** each value contains only primitive values, arrays, and plain objects
- **THEN** each value can be transported later by Socket.IO without DOM, Canvas, React, browser event, or function references

#### Scenario: Renderer consumes complete game state

- **WHEN** the render module receives a GameState value during a playing round
- **THEN** the value contains all data needed to draw the arena, obstacles, both tanks, projectiles, scores, current round, current map identity, game status, and winner identity
- **THEN** the render module does not need to read keyboard state, React component state, map catalog module state, or collision module state

##### Example: required contract data

| Contract | Required data |
| -------- | ------------- |
| PlayerInput | moveForward, moveBackward, turnLeft, turnRight, fire |
| MatchConfig | totalRounds |
| MapDefinition | mapId, name, difficulty, arena, spawns, obstacles |
| MapVoteState | eligibleMapIds, requiredVoterIds, votes, selectedMapId |
| GameState arena | width, height |
| GameState tank | playerId, position, rotation, alive state, reload timer |
| GameState projectile | projectileId, ownerId, position, velocity, active state |
| GameState obstacle | obstacleId, position, size |
| GameState match | scores, round number, status, currentMapId, matchConfig, roundWinnerId, mapVote, winnerId |

### Requirement: Projectile Combat And Match Flow

The frontend-game capability SHALL support local projectile combat, score tracking, fixed-round match flow, round-over pause, map voting between non-final rounds, and match completion after the configured final round. A valid hit SHALL increment the shooter's score by one and end the current round. The local match winner SHALL be the player with the highest score after the configured total round count is complete.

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

- **WHEN** a projectile owned by one player overlaps the opposing player's tank during a non-final playing round
- **THEN** the shooter's score increases by one
- **THEN** the GameState status becomes round-over
- **THEN** roundWinnerId identifies the shooter
- **THEN** tanks and projectiles stop advancing until the next round starts after map voting

#### Scenario: Map vote starts the next round

- **WHEN** a non-final round is over and map voting selects a map
- **THEN** the selected map becomes the currentMapId for the next round
- **THEN** tanks return to the selected map's starting positions
- **THEN** all active projectiles are removed
- **THEN** the round number increases by one
- **THEN** the GameState status becomes playing

#### Scenario: Final configured round completes the match

- **WHEN** a projectile hit ends the configured final round
- **THEN** the shooter's score increases by one
- **THEN** the next GameState status is match-over
- **THEN** winnerId identifies the player with the highest final score
- **THEN** local gameplay stops advancing tank movement, reload timers, and projectile movement until the user starts a new match

##### Example: fixed three-round match

- **GIVEN** MatchConfig totalRounds is 3
- **GIVEN** the match is playing round 3 with scores p1=1 and p2=1
- **WHEN** p1 scores a projectile hit
- **THEN** the match status becomes match-over
- **THEN** scores are p1=2 and p2=1
- **THEN** winnerId is p1

### Requirement: Local Verification

The frontend-game capability SHALL include local verification for the Phase 1.5 game foundation. Automated tests MUST cover deterministic updates, movement blocking, projectile collision, fixed-round match completion, non-playing status pauses, map catalog shape, map vote resolution, tie-breaker determinism, score changes, round-over, map-vote, round reset, and match completion.

#### Scenario: Automated tests verify game rules and voting rules

- **WHEN** the frontend test command runs
- **THEN** tests verify deterministic updates, arena and obstacle blocking, projectile removal, score increment, round-over behavior, map vote pending behavior, unique highest vote resolution, tied highest vote resolution through an injected tie-breaker, selected map round reset, fixed-round match-over behavior, and non-playing status pause behavior

#### Scenario: Build verifies application integration

- **WHEN** the frontend build command runs after tests pass
- **THEN** the command verifies TypeScript compilation and Vite bundling for the React app, match setup UI, map voting UI, map catalog, map voting helpers, and game modules
