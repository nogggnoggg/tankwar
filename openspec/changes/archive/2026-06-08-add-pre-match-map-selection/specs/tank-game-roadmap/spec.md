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

### Requirement: Local Verification

The local frontend SHALL include local verification for the Phase 1.5 and Phase 1.6 game foundation. Automated tests MUST cover deterministic updates, movement blocking, projectile collision, rounds-per-map setup, selected starting map setup, non-playing status pauses, map catalog shape, map vote resolution, tie-breaker determinism, score changes, round-over, same-map next-round reset, map-cycle-complete voting, selected-map next-cycle reset, score preservation across map cycles, no match-over production, fullscreen layout build integration, and render no-mutation.

#### Scenario: Automated tests verify game rules, setup rules, and voting rules

- **WHEN** the frontend test command runs
- **THEN** tests verify deterministic updates, arena and obstacle blocking, projectile removal, score increment, round-over behavior, same-map next-round behavior before map-cycle completion, map vote pending behavior, unique highest vote resolution, tied highest vote resolution through an injected tie-breaker, selected starting map behavior, selected map next-cycle reset, no match-over production, and non-playing status pause behavior

#### Scenario: Build verifies application integration

- **WHEN** the frontend build command runs after tests pass
- **THEN** the command verifies TypeScript compilation and Vite bundling for the React app, fullscreen gameplay shell, overlay setup UI, pre-match map selection UI, overlay map voting UI, map catalog, map voting helpers, map-cycle transition helpers, and game modules

### Requirement: Local Map-Cycle Setup

The local frontend SHALL start local play in pre-match setup before gameplay simulation begins. The setup flow MUST let the user choose rounds per map from 3, 5, or 7 and choose a starting map from the local map catalog. The selected rounds value MUST be stored in a serializable `MatchConfig` value as `roundsPerMap`. The selected starting map MUST be represented by a serializable map id from the local catalog.

#### Scenario: Pre-match setup gates simulation

- **WHEN** the local app first loads or the user starts a new local session
- **THEN** the game status is pre-match
- **THEN** tank movement, reload timers, and projectile movement do not advance
- **THEN** the user sees setup controls for choosing rounds per map and starting map before starting play

#### Scenario: Supported setup creates match config and starts on default map

- **WHEN** the user chooses 5 rounds per map, keeps the default starting map, and starts play
- **THEN** the next `GameState` has status playing
- **THEN** `MatchConfig` contains `roundsPerMap` equal to 5
- **THEN** the first map cycle starts at round 1 on `training-yard`

##### Example: supported rounds per map options

| User choice | `MatchConfig.roundsPerMap` | Play starts |
| ----------- | -------------------------- | ----------- |
| 3 | 3 | yes |
| 5 | 5 | yes |
| 7 | 7 | yes |

#### Scenario: Invalid rounds per map does not start play

- **WHEN** a value outside 3, 5, or 7 is submitted as rounds per map
- **THEN** the game remains in pre-match setup
- **THEN** no gameplay simulation starts from that value

### Requirement: Phase 1.6 Pre-Match Map Selection

Phase 1.6 SHALL expose the existing local map catalog during pre-match setup so users can choose the starting map before gameplay begins. This phase MUST use the existing serializable `MapDefinition` catalog and MUST NOT introduce database storage, remote map loading, or a map editor.

#### Scenario: Pre-match setup shows available maps

- **WHEN** the local app is in pre-match setup
- **THEN** the UI shows the available starting maps from the local catalog
- **THEN** both `training-yard` and `crossfire` are visible as choices
- **THEN** each visible map choice includes enough metadata for the user to distinguish maps, at minimum map name and difficulty

#### Scenario: Selected starting map starts first map cycle

- **WHEN** the user selects `crossfire` during pre-match setup
- **WHEN** the user chooses a supported `roundsPerMap` value and starts play
- **THEN** the next `GameState` has status playing
- **THEN** `currentMapId` is `crossfire`
- **THEN** round is 1 and `mapCycle` is 1
- **THEN** tanks and obstacles are created from the selected map's `MapDefinition`

#### Scenario: Default starting map remains deterministic

- **WHEN** the user starts play without changing the starting map selection
- **THEN** the first map cycle starts on the default local map, `training-yard`
- **THEN** this default does not prevent the user from selecting `crossfire` before Start

#### Scenario: Post-map-cycle voting remains unchanged

- **WHEN** the first map cycle completes
- **THEN** the game still enters map-vote after the final configured round of the map cycle
- **THEN** voters can still choose among the same eligible local maps
- **THEN** selected map vote resolution still starts the next map cycle with round reset to 1 and scores preserved

##### Example: Phase 1.6 setup outcomes

| Starting map choice | `roundsPerMap` | First `currentMapId` | First round | First `mapCycle` |
| ------------------- | -------------- | -------------------- | ----------- | ---------------- |
| default | 3 | training-yard | 1 | 1 |
| training-yard | 5 | training-yard | 1 | 1 |
| crossfire | 7 | crossfire | 1 | 1 |
