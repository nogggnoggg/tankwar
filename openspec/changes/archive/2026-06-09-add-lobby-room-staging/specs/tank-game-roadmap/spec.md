## MODIFIED Requirements

### Requirement: Roadmap Owns Phase Sequencing

The TankWar roadmap SHALL define the ordered proposal groups used to develop the project as a staged learning program.

#### Scenario: Agent identifies the next phase

- **WHEN** an agent reads the TankWar roadmap before creating a new phase proposal
- **THEN** the agent can identify the ordered proposal groups, each group's learning focus, and each group's completion standard

##### Example: proposal group order

| Order | Proposal Group | Learning Focus |
| ----- | -------------- | -------------- |
| 0 | `define-tankwar-learning-roadmap` | Spectra roadmap governance and handoff rules |
| 1 | `build-local-react-game` | React, TypeScript, Canvas, and local game state architecture |
| 1.5 | `add-local-match-setup-map-voting` / `refine-map-cycle-fullscreen-gameplay` | Frontend state machine, match setup, map catalog, local map voting, and fullscreen gameplay UI |
| 1.6 | `add-pre-match-map-selection` | Pre-match setup UX, map catalog visibility, and selected starting map flow |
| 2 | `add-node-socket-server` | Node.js, Express, Socket.IO connection, and event contract basics |
| 3 | `add-room-server-game-loop` | Rooms, server authoritative game loop, and realtime state broadcast |
| 4 | `add-lobby-room-staging` | Player profile, lobby chat, explicit room creation, room list, and room preparation lifecycle |
| 5 | `add-variable-player-rooms-spectators` | 4-6 player gameplay model, variable player slots, late-join spectators, and hit-player spectating |
| 6 | `add-match-records` | Multi-player match result persistence and recent match reads |
| 7 | `deploy-zeabur` | Deployment, environment configuration, and online stability checks |

---
### Requirement: Roadmap Defines Required Current Specs By Phase

The TankWar roadmap SHALL define the current spec files each phase proposal MUST read before drafting, applying, or archiving that phase. This phase context table MUST be maintained whenever an archived proposal creates or modifies a current spec that later phases rely on.

#### Scenario: Agent expands phase context from roadmap

- **WHEN** an agent starts a proposal for a roadmap phase after reading this roadmap
- **THEN** the agent reads every file listed for that phase in the Required Current Specs By Phase table
- **THEN** the proposal cites those current specs as primary context
- **THEN** archived changes are used only as historical context

##### Example: required current specs by phase

| Phase | Required current specs |
| ----- | ---------------------- |
| 4 | `openspec/specs/tank-game-roadmap/spec.md`, `openspec/specs/realtime-server/spec.md`, `openspec/specs/room-game-loop/spec.md` |
| 5 | `openspec/specs/tank-game-roadmap/spec.md`, `openspec/specs/realtime-server/spec.md`, `openspec/specs/room-game-loop/spec.md`, `openspec/specs/lobby-room-staging/spec.md` |
| 6 | `openspec/specs/tank-game-roadmap/spec.md`, `openspec/specs/realtime-server/spec.md`, `openspec/specs/room-game-loop/spec.md`, `openspec/specs/lobby-room-staging/spec.md`, future multiplayer gameplay spec after Phase 5 archives |
| 7 | `openspec/specs/tank-game-roadmap/spec.md`, `openspec/specs/realtime-server/spec.md`, `openspec/specs/room-game-loop/spec.md`, `openspec/specs/lobby-room-staging/spec.md`, future multiplayer gameplay spec after Phase 5 archives, future `openspec/specs/match-records/spec.md` after Phase 6 archives |

#### Scenario: Archive-created current spec updates later phase context

- **WHEN** a proposal is archived and creates or modifies a current spec needed by a later phase
- **THEN** the archive/apply work updates the Required Current Specs By Phase table
- **THEN** every later affected phase row lists the new or modified current spec
- **THEN** the matching roadmap handoff names the behavior that later phase must inherit from that spec

##### Example: Phase 5 inherits lobby staging context

- **GIVEN** `add-lobby-room-staging` archived and created `openspec/specs/lobby-room-staging/spec.md`
- **WHEN** Phase 5 `add-variable-player-rooms-spectators` is proposed
- **THEN** the Phase 5 required context includes `lobby-room-staging`
- **THEN** the proposal uses room capacity, participants, ready-to-start state, and staging lifecycle as its multiplayer gameplay input

#### Scenario: Future domain spec extends deployment context

- **WHEN** Phase 6 `add-match-records` archives and creates `openspec/specs/match-records/spec.md`
- **THEN** the Phase 7 required context row is updated to include `match-records`
- **THEN** Phase 7 deployment planning reads match record behavior from the current spec rather than archived Phase 6 artifacts

## ADDED Requirements

### Requirement: Roadmap Inserts Lobby Staging Before Multiplayer Gameplay

The roadmap SHALL place lobby room staging before 4-6 player gameplay, match records, and deployment. Phase 4 SHALL create the lobby and room preparation foundation without changing the game core to support 4-6 active tanks.

#### Scenario: Phase 4 prepares Phase 5

- **WHEN** `add-lobby-room-staging` is completed and archived
- **THEN** the roadmap records display name, lobby chat, Create Room, room list, room staging, ready gate, kick, exit, and room close as delivered Phase 4 behavior
- **THEN** the Phase 5 roadmap row depends on ready-to-start staging rooms with capacity 4, 5, or 6
- **THEN** Phase 5 owns 4-6 player gameplay and spectator behavior

#### Scenario: Match records move after multiplayer gameplay

- **WHEN** the roadmap includes `add-variable-player-rooms-spectators` before match persistence
- **THEN** `add-match-records` depends on the multi-player match result shape delivered by Phase 5
- **THEN** match record persistence does not lock in the earlier Phase 3 1v1-only winner and loser payload as the final record shape
