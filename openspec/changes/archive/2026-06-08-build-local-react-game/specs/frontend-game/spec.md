## ADDED Requirements

### Requirement: Local Browser Game Shell

The frontend-game capability SHALL provide a Vite React TypeScript browser application for the Phase 1 local TankWar game. The application SHALL run the playable game without requiring a backend service.

#### Scenario: Local game starts in browser

- **WHEN** a developer installs dependencies and starts the frontend development command
- **THEN** the browser displays the TankWar game screen with the Canvas playfield, both player score indicators, and active local controls
- **THEN** no HTTP API server or Socket.IO server is required for play

#### Scenario: Static production build completes

- **WHEN** the frontend build command runs
- **THEN** TypeScript checking and Vite bundling complete successfully
- **THEN** the generated frontend assets contain the React app and local game modules

### Requirement: Stable Local Game Contracts

The frontend-game capability SHALL define serializable TypeScript contracts named PlayerInput and GameState. PlayerInput MUST represent movement, turning, and fire intent with primitive values. GameState MUST contain arena dimensions, two tank states, projectile states, obstacle states, score values, round number, game status, and winner identity when a match is complete.

#### Scenario: Player input is serializable

- **WHEN** keyboard state is sampled for a player
- **THEN** the resulting PlayerInput contains only primitive fields for moveForward, moveBackward, turnLeft, turnRight, and fire intent
- **THEN** the PlayerInput value can be copied or serialized without DOM, Canvas, React, or browser event references

#### Scenario: Renderer consumes complete game state

- **WHEN** the render module receives a GameState value
- **THEN** the value contains all data needed to draw the arena, obstacles, both tanks, projectiles, scores, current round, game status, and winner identity
- **THEN** the render module does not need to read keyboard state, React component state, or collision module state

##### Example: required contract data

| Contract | Required data |
| -------- | ------------- |
| PlayerInput | moveForward, moveBackward, turnLeft, turnRight, fire |
| GameState arena | width, height |
| GameState tank | playerId, position, rotation, alive state, reload timer |
| GameState projectile | projectileId, ownerId, position, velocity, active state |
| GameState obstacle | obstacleId, position, size |
| GameState match | scores for both players, round number, status, winnerId |

### Requirement: Local Keyboard Controls

The frontend-game capability SHALL support two local players on one keyboard. Player one controls SHALL map to W, S, A, D, and Space. Player two controls SHALL map to ArrowUp, ArrowDown, ArrowLeft, ArrowRight, and Enter.

#### Scenario: Player one input mapping

- **WHEN** W, S, A, D, or Space is pressed during input sampling
- **THEN** player one's PlayerInput reflects forward movement, backward movement, left turn, right turn, or fire intent for the matching key

#### Scenario: Player two input mapping

- **WHEN** ArrowUp, ArrowDown, ArrowLeft, ArrowRight, or Enter is pressed during input sampling
- **THEN** player two's PlayerInput reflects forward movement, backward movement, left turn, right turn, or fire intent for the matching key

#### Scenario: Released keys clear intent

- **WHEN** a mapped key is released before the next input sample
- **THEN** the matching PlayerInput field is false for the next update

### Requirement: Separated Local Game Modules

The frontend-game capability SHALL separate state construction, input sampling, update logic, collision handling, and Canvas rendering into explicit modules. The update logic MUST accept previous GameState, per-player PlayerInput values, and elapsed time as inputs and MUST return the next GameState without reading from React components, DOM events, or Canvas drawing state.

#### Scenario: Frame processing uses separated modules

- **WHEN** the React shell processes an animation frame
- **THEN** input sampling produces one PlayerInput per player
- **THEN** update logic receives the previous GameState, both PlayerInput values, and elapsed time
- **THEN** rendering receives the returned GameState and draws it to Canvas

#### Scenario: Update logic is deterministic for equal inputs

- **WHEN** update logic receives the same previous GameState, the same PlayerInput values, and the same elapsed time twice
- **THEN** both calls return equivalent next GameState values
- **THEN** neither call depends on DOM event objects, Canvas context state, random numbers, wall-clock time, or React component internals

### Requirement: Tank Movement And Collision

The frontend-game capability SHALL update tank rotation and movement from PlayerInput while preventing tanks from leaving the arena or overlapping blocking obstacles. Collision resolution MUST keep tank positions valid after every update.

#### Scenario: Tank rotates and moves from input

- **WHEN** a tank receives turnLeft or turnRight input during an update
- **THEN** the tank rotation changes in the requested direction according to the elapsed time
- **WHEN** the tank receives moveForward or moveBackward input during an update
- **THEN** the tank position changes along its current rotation according to the elapsed time

#### Scenario: Arena bounds block tank movement

- **WHEN** an update would move a tank outside the arena bounds
- **THEN** the next GameState keeps the tank inside the arena
- **THEN** the tank remains playable on the next update

#### Scenario: Obstacles block tank movement

- **WHEN** an update would move a tank into a blocking obstacle
- **THEN** the next GameState prevents the tank from overlapping the obstacle
- **THEN** the tank remains playable on the next update

### Requirement: Projectile Combat And Match Flow

The frontend-game capability SHALL support local projectile combat, score tracking, round reset, and match completion. A valid hit SHALL increment the shooter's score by one. The first player to reach three points SHALL win the local match.

#### Scenario: Firing creates a projectile after reload

- **WHEN** a player's PlayerInput has fire intent and that player's tank reload timer is complete
- **THEN** the next GameState contains a new projectile owned by that player
- **THEN** the projectile starts at the firing tank's muzzle and travels along the tank rotation on later updates
- **THEN** the firing tank's reload timer prevents immediate repeated firing

#### Scenario: Projectile is removed by obstacle or arena exit

- **WHEN** a projectile overlaps a blocking obstacle or leaves the arena bounds during an update
- **THEN** the next GameState removes that projectile
- **THEN** no score changes from that projectile

#### Scenario: Projectile hit scores and resets round

- **WHEN** a projectile owned by one player overlaps the opposing player's tank during an update
- **THEN** the shooter's score increases by one
- **THEN** the round number increases by one
- **THEN** tanks return to starting positions and all active projectiles are removed

#### Scenario: Third point completes the match

- **WHEN** a projectile hit increases a player's score to three
- **THEN** the next GameState status is match-over
- **THEN** winnerId identifies the player whose score reached three
- **THEN** local gameplay stops advancing tank movement and projectile movement until the user starts a new match

### Requirement: Canvas Rendering From GameState

The frontend-game capability SHALL render the local game to HTML Canvas using GameState as the rendering source. Rendering MUST show the arena, blocking obstacles, both tanks, tank facing direction, active projectiles, scores, current round, and match status.

#### Scenario: Canvas shows current game state

- **WHEN** the render module receives a GameState during a playing round
- **THEN** the Canvas displays the arena, all blocking obstacles, both tanks with distinct visual identities, facing direction for each tank, all active projectiles, both scores, and the current round number

#### Scenario: Canvas shows match completion

- **WHEN** the render module receives a GameState with status match-over
- **THEN** the Canvas displays the final score and winner identity
- **THEN** the React shell exposes a local command to start a new match

#### Scenario: Rendering does not mutate game state

- **WHEN** the render module draws a GameState to Canvas
- **THEN** the GameState value remains equivalent after rendering
- **THEN** simulation changes occur only through the update logic

### Requirement: Local Verification

The frontend-game capability SHALL include local verification for the Phase 1 game foundation. Automated tests MUST cover deterministic update behavior, movement blocking, projectile collision, score changes, round reset, and match completion.

#### Scenario: Automated tests verify game rules

- **WHEN** the frontend test command runs
- **THEN** tests verify deterministic updates, arena and obstacle blocking, projectile removal, score increment, round reset, and match-over behavior at three points

#### Scenario: Build verifies application integration

- **WHEN** the frontend build command runs after tests pass
- **THEN** the command verifies TypeScript compilation and Vite bundling for the React app and game modules
