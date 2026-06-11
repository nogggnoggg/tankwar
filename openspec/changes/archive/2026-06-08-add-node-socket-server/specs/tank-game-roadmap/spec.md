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

### Requirement: Proposals Reference Current Specs

Each TankWar phase proposal SHALL reference this roadmap phase and the current behavior requirements in this same spec as its primary context. Archived proposals MUST NOT be used as the primary source of current system behavior. When a refinement changes a prior phase before the next phase begins, later proposals MUST reference the refined current requirements and roadmap handoff.

#### Scenario: Proposal starts after a prior phase is archived

- **WHEN** an agent creates a proposal after a previous proposal group has been archived
- **THEN** the new proposal cites the TankWar roadmap phase and current requirements in this spec that describe completed behavior
- **THEN** archived changes are treated only as historical context

##### Example: phase 2 context source

- **GIVEN** `add-local-match-setup-map-voting`, `refine-map-cycle-fullscreen-gameplay`, and `add-pre-match-map-selection` have been archived and this roadmap contains the consolidated local frontend requirements
- **WHEN** an agent creates `add-node-socket-server`
- **THEN** the proposal references `tank-game-roadmap` phase 2 and the local frontend requirements in this spec
- **THEN** the archived `build-local-react-game`, `add-local-match-setup-map-voting`, `refine-map-cycle-fullscreen-gameplay`, and `add-pre-match-map-selection` changes are used only for historical rationale
- **THEN** the Phase 2 proposal treats `roundsPerMap`, selected starting map, local map catalog, and endless map-cycle voting as the current frontend contract

#### Scenario: Phase 3 proposal starts after realtime server completion

- **WHEN** an agent creates `add-room-server-game-loop` after `add-node-socket-server` is archived
- **THEN** the proposal references `tank-game-roadmap` phase 3 and the `realtime-server` current spec
- **THEN** the proposal treats Phase 2 connection lifecycle, Socket.IO client identity, shared event names, and setup snapshot payloads as current realtime contracts
- **THEN** archived Phase 2 change artifacts are used only for historical rationale

### Requirement: Domain Specs Are Added Incrementally

The TankWar roadmap SHALL require domain specs to be created or modified only when a phase proposal defines current behavior for that domain. The local frontend domain is an exception by project decision: its current behavior is consolidated into this roadmap instead of remaining in a separate `frontend-game` spec file.

#### Scenario: Roadmap proposal completes before game implementation

- **WHEN** the roadmap proposal is completed
- **THEN** the only required new capability spec is `tank-game-roadmap`
- **THEN** `realtime-server`, `room-game-loop`, `match-records`, and `deployment` specs remain future outputs of their corresponding proposal groups

##### Example: phase 0 spec output

- **GIVEN** no game runtime has been implemented
- **WHEN** `define-tankwar-learning-roadmap` is applied
- **THEN** `openspec/specs/tank-game-roadmap/spec.md` exists

#### Scenario: Runtime phase defines behavior

- **WHEN** a later phase proposal introduces server, room, persistence, or deployment behavior
- **THEN** that proposal creates or modifies the matching domain spec for the behavior it introduces

##### Example: phase-owned domain spec

| Proposal Group | Current Spec Created Or Modified |
| -------------- | -------------------------------- |
| `build-local-react-game` | `tank-game-roadmap` after consolidation |
| `add-local-match-setup-map-voting` | `tank-game-roadmap` after consolidation |
| `refine-map-cycle-fullscreen-gameplay` | `tank-game-roadmap` after consolidation |
| `add-pre-match-map-selection` | `tank-game-roadmap` after consolidation |
| `add-node-socket-server` | `realtime-server` |
| `add-room-server-game-loop` | `room-game-loop` |
| `add-match-records` | `match-records` |
| `deploy-zeabur` | `deployment` |

#### Scenario: Realtime phase creates server domain spec

- **WHEN** `add-node-socket-server` is completed and archived
- **THEN** `openspec/specs/realtime-server/spec.md` exists as the current source of truth for Phase 2 server and Socket.IO behavior
- **THEN** later room and game-loop proposals reference `realtime-server` instead of re-deriving Phase 2 connection contracts from archived artifacts
