## MODIFIED Requirements

### Requirement: Roadmap Records Phase Handoff

The TankWar roadmap SHALL record phase status, delivered outcomes, dependencies, and handoff notes for every proposal group. When a completed phase receives a corrective refinement before the next phase begins, the roadmap MUST record the final refined behavior, not the superseded intermediate behavior.

#### Scenario: Completed phase prepares the next phase

- **WHEN** a proposal group is completed and archived
- **THEN** the roadmap records the completed status, delivered outcomes, and handoff notes required by the next proposal group

##### Example: handoff fields

| Field | Required Content |
| ----- | ---------------- |
| Status | planned, active, or completed |
| Depends On | Prior proposal groups or current specs required before starting |
| Delivered | Observable capabilities or artifacts produced by the phase |
| Handoff To Next Phase | Specific facts the next proposal group relies on |

#### Scenario: Phase 1.5 refinement updates Socket.IO handoff

- **WHEN** `refine-map-cycle-fullscreen-gameplay` is completed and current behavior is consolidated into this roadmap
- **THEN** the Phase 1.5 roadmap row records fullscreen gameplay-first layout, `roundsPerMap` setup, endless map-cycle lifecycle, and map voting after each completed map cycle
- **THEN** the Phase 2 roadmap row depends on the refined contracts in this spec rather than superseded `totalRounds` or per-round-vote behavior

##### Example: Phase 1.5 final handoff fields

| Field | Required Content |
| ----- | ---------------- |
| Status | completed after `add-local-match-setup-map-voting` and `refine-map-cycle-fullscreen-gameplay` are both applied and archived |
| Delivered | Local fullscreen gameplay shell, overlay setup and voting UI, two local maps, serializable `MatchConfig.roundsPerMap`, `MapDefinition`, `MapVoteState`, and `GameState.mapCycle` contract |
| Handoff To Next Phase | Phase 2 Socket.IO transport uses `roundsPerMap`, `currentMapId`, `mapCycle`, round within map cycle, score values, available map ids, and generic voter-shaped map votes |

#### Scenario: Phase 1.6 completion updates selected-map handoff

- **WHEN** `add-pre-match-map-selection` is completed and archived
- **THEN** the Phase 1.6 roadmap row records completed status, pre-match map catalog display, starting-map selection control, and selected-map startup behavior
- **THEN** the Phase 2 roadmap row depends on selected starting map state in addition to rounds-per-map setup and map-cycle voting

##### Example: Phase 1.6 final handoff fields

| Field | Required Content |
| ----- | ---------------- |
| Status | completed after `add-pre-match-map-selection` is applied and archived |
| Delivered | Pre-match map catalog display, starting-map selection control, selected-map startup behavior, and verification that `training-yard` and `crossfire` are both visible before Start |
| Handoff To Next Phase | Phase 2 Socket.IO setup transports `roundsPerMap` and selected starting `mapId` before gameplay begins |

#### Scenario: Phase 2 completion updates room-game-loop handoff

- **WHEN** `add-node-socket-server` is completed and archived
- **THEN** the Phase 2 roadmap row records completed status, local Express server delivery, Socket.IO connection lifecycle, shared realtime event contracts, and two-client test message verification
- **THEN** the Phase 3 roadmap row depends on the `realtime-server` current spec in addition to local frontend setup and map-cycle contracts

##### Example: Phase 2 final handoff fields

| Field | Required Content |
| ----- | ---------------- |
| Status | completed after `add-node-socket-server` is applied and archived |
| Delivered | Local Node.js Express server serving the built app, Socket.IO endpoint, shared event contract module, browser realtime status, client hello setup snapshot, server welcome, connected client count, and test message exchange |
| Handoff To Next Phase | Phase 3 room and server game loop work uses the Phase 2 connection lifecycle, Socket.IO client identity, event naming pattern, setup snapshot fields, and two-client integration test approach |

#### Scenario: Phase 3 completion updates match-records handoff

- **WHEN** `add-room-server-game-loop` is completed and archived
- **THEN** the Phase 3 roadmap row records completed status, room membership, server-authoritative game loop, client input synchronization, server `GameState` broadcast, match completion, and two-client verification
- **THEN** the Phase 4 roadmap row depends on the `server:match-ended` payload emitted by the room game loop

##### Example: Phase 3 final handoff fields

| Field | Required Content |
| ----- | ---------------- |
| Status | completed after `add-room-server-game-loop` is applied and archived |
| Delivered | In-memory two-player rooms, p1/p2 slot assignment, serialized `PlayerInput` events, server-owned `GameState` tick loop, `server:room-state` broadcasts, ready/map-vote transitions, and `server:match-ended` result emission |
| Handoff To Next Phase | Phase 4 match record persistence uses the server-owned match end event containing winner, loser, room id, match start time, match end time, duration, final scores, rounds per map, ending map id, and map cycle |

#### Scenario: Phase 3 control correction updates room handoff

- **WHEN** `standardize-room-client-controls` is completed and archived after `add-room-server-game-loop`
- **THEN** the roadmap timeline records the change as a post-Phase-3 correction discovered during two-page manual room testing
- **THEN** the current Phase 3 summary records that every browser room client sends WASD and Space input for its assigned slot regardless of `p1` or `p2` assignment
- **THEN** local keyboard control requirements distinguish same-window local-only player controls from room-client controls
- **THEN** Phase 4 proposal context continues to use `tank-game-roadmap`, `realtime-server`, and `room-game-loop` as required current specs

#### Scenario: Phase 3 socket-count correction updates disconnect handoff

- **WHEN** `clarify-socket-count-and-disconnect-cleanup` is completed and archived after `add-room-server-game-loop`
- **THEN** the roadmap timeline records the change as a post-Phase-3 correction discovered during close-and-reopen browser testing
- **THEN** the current Phase 2 summary records that the realtime status count is a Socket.IO socket count rather than a human user, browser-window, room player, or active room count
- **THEN** the current Phase 3 summary records that browser page lifecycle cleanup disconnects realtime and room sockets where page exit events are delivered
- **THEN** the current Phase 3 summary records that room slot release and empty room cleanup remain server-owned disconnect responsibilities
- **THEN** Phase 4 proposal context treats socket count as diagnostic realtime status and uses `server:match-ended` plus room state, not socket count, as match-record source data
