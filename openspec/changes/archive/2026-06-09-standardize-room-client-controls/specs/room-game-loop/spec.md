## MODIFIED Requirements

### Requirement: Browser Room Client Mode

The browser frontend SHALL expose a room mode for two-tab or multi-browser realtime play while preserving the existing local-only game. In room mode, the browser SHALL join a room, display room id and assigned player slot, send keyboard input for its assigned server slot, render the latest server room `GameState`, and display match ended state from the server. Each room client SHALL use the same local WASD and Space control profile regardless of whether the server assigns that client to `p1` or `p2`. The assigned player slot SHALL determine which server-side player receives the serialized `PlayerInput`; it MUST NOT determine which keyboard keys the browser requires from the local user.

#### Scenario: Browser joins room and displays assigned slot

- **WHEN** the React app is served from the realtime server
- **WHEN** the user joins room `alpha`
- **THEN** the browser emits `client:join-room` with room id `alpha` and the current setup snapshot
- **THEN** after `server:room-joined`, the UI shows room id `alpha` and the assigned player slot `p1` or `p2`

#### Scenario: Room client controls are slot-independent

- **WHEN** the browser is in room mode for room `alpha`
- **WHEN** the server has assigned that browser to player slot `p2`
- **WHEN** the local user presses W, A, S, D, or Space
- **THEN** the browser sends a `client:player-input` payload containing the matching `PlayerInput` intent for its assigned room slot
- **THEN** the local user can move, turn, and fire the assigned room tank without pressing Arrow keys or Enter

##### Example: room client input profile

| Local key | `PlayerInput` field |
| --------- | ------------------- |
| W | `moveForward` |
| S | `moveBackward` |
| A | `turnLeft` |
| D | `turnRight` |
| Space | `fire` |

#### Scenario: Browser renders server-controlled game state

- **WHEN** the browser is in room mode and receives `server:room-state`
- **THEN** the Canvas renders the `GameState` from that payload
- **THEN** the browser room mode does not call the local animation-frame update loop to mutate the authoritative room `GameState`

#### Scenario: Local-only game remains usable without realtime room

- **WHEN** the app is served from a frontend-only development server or no room has been joined
- **THEN** the existing pre-match setup and local keyboard gameplay remain usable
- **THEN** the absence of room events does not throw an uncaught React runtime error
- **THEN** same-window local-only gameplay still maps player two controls to ArrowUp, ArrowDown, ArrowLeft, ArrowRight, and Enter

#### Scenario: Match ended state is visible in the browser

- **WHEN** the browser receives `server:match-ended` for its current room
- **THEN** the UI shows the winner, loser, final score, room id, and duration from the payload
- **THEN** room input controls no longer send gameplay input for that ended room
