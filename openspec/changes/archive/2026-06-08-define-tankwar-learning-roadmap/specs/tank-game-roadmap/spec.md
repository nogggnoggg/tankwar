## ADDED Requirements

### Requirement: Roadmap Owns Phase Sequencing

The TankWar roadmap SHALL define the ordered proposal groups used to develop the project as a staged learning program.

#### Scenario: Agent identifies the next phase

- **WHEN** an agent reads the TankWar roadmap before creating a new phase proposal
- **THEN** the agent can identify the ordered proposal groups, each group's learning focus, and each group's completion standard

##### Example: proposal group order

| Order | Proposal Group | Learning Focus |
| ----- | -------------- | -------------- |
| 0 | define-tankwar-learning-roadmap | Spectra roadmap governance and handoff rules |
| 1 | build-local-react-game | React, TypeScript, Canvas, and local game state architecture |
| 2 | add-node-socket-server | Node.js, Express, Socket.IO connection, and event contract basics |
| 3 | add-room-server-game-loop | Rooms, server authoritative game loop, and realtime state broadcast |
| 4 | add-match-records | Match result persistence and recent match reads |
| 5 | deploy-zeabur | Deployment, environment configuration, and online stability checks |

### Requirement: Roadmap Records Phase Handoff

The TankWar roadmap SHALL record phase status, delivered outcomes, dependencies, and handoff notes for every proposal group.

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

### Requirement: Proposals Reference Current Specs

Each TankWar phase proposal SHALL reference the roadmap phase and relevant current domain specs as its primary context. Archived proposals MUST NOT be used as the primary source of current system behavior.

#### Scenario: Proposal starts after a prior phase is archived

- **WHEN** an agent creates a proposal after a previous proposal group has been archived
- **THEN** the new proposal cites the TankWar roadmap phase and current specs that describe completed behavior
- **THEN** archived changes are treated only as historical context

##### Example: phase 2 context source

- **GIVEN** `build-local-react-game` has been archived and `frontend-game` exists as a current spec
- **WHEN** an agent creates `add-node-socket-server`
- **THEN** the proposal references `tank-game-roadmap` phase 2 and `frontend-game`
- **THEN** the archived `build-local-react-game` change is used only for historical rationale

### Requirement: Roadmap Separates Artifact Responsibilities

The TankWar roadmap SHALL define the responsibilities of PRD, roadmap spec, domain specs, active changes, and archived changes.

#### Scenario: Agent chooses where to capture information

- **WHEN** an agent needs to record product intent, phase sequencing, current behavior, active work, or historical decisions
- **THEN** the roadmap provides a distinct destination for each information type

##### Example: artifact responsibility map

| Information Type | Destination |
| ---------------- | ----------- |
| Product intent and MVP direction | PRD source material |
| Phase sequencing and handoff | openspec/specs/tank-game-roadmap/spec.md |
| Current frontend, server, room, records, and deployment behavior | openspec/specs domain specs |
| Work currently being proposed or implemented | openspec/changes active change artifacts |
| Historical decisions from completed work | openspec/changes/archive archived changes |

### Requirement: Domain Specs Are Added Incrementally

The TankWar roadmap SHALL require domain specs to be created or modified only when a phase proposal defines current behavior for that domain.

#### Scenario: Roadmap proposal completes before game implementation

- **WHEN** the roadmap proposal is completed
- **THEN** the only required new capability spec is tank-game-roadmap
- **THEN** frontend-game, realtime-server, room-game-loop, match-records, and deployment specs remain future outputs of their corresponding proposal groups

##### Example: phase 0 spec output

- **GIVEN** no game runtime has been implemented
- **WHEN** `define-tankwar-learning-roadmap` is applied
- **THEN** `openspec/specs/tank-game-roadmap/spec.md` exists
- **THEN** `openspec/specs/frontend-game/spec.md` does not need to exist yet

#### Scenario: Runtime phase defines behavior

- **WHEN** a later phase proposal introduces frontend, server, room, persistence, or deployment behavior
- **THEN** that proposal creates or modifies the matching domain spec for the behavior it introduces

##### Example: phase-owned domain spec

| Proposal Group | Domain Spec Created Or Modified |
| -------------- | -------------------------------- |
| `build-local-react-game` | `frontend-game` |
| `add-node-socket-server` | `realtime-server` |
| `add-room-server-game-loop` | `room-game-loop` |
| `add-match-records` | `match-records` |
| `deploy-zeabur` | `deployment` |
