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

- **WHEN** refine-map-cycle-fullscreen-gameplay is completed and the frontend-game current spec is updated
- **THEN** the Phase 1.5 roadmap row records fullscreen gameplay-first layout, roundsPerMap setup, endless map-cycle lifecycle, and map voting after each completed map cycle
- **THEN** the Phase 2 roadmap row depends on the refined frontend-game contracts rather than superseded totalRounds or per-round-vote behavior

##### Example: Phase 1.5 final handoff fields

| Field | Required Content |
| ----- | ---------------- |
| Status | completed after add-local-match-setup-map-voting and refine-map-cycle-fullscreen-gameplay are both applied and archived |
| Delivered | Local fullscreen gameplay shell, overlay setup and voting UI, two local maps, serializable MatchConfig roundsPerMap, MapDefinition, MapVoteState, and GameState map-cycle contract |
| Handoff To Next Phase | Phase 2 Socket.IO transport uses roundsPerMap, currentMapId, mapCycle, round within map cycle, score values, available map ids, and generic voter-shaped map votes |

### Requirement: Proposals Reference Current Specs

Each TankWar phase proposal SHALL reference the roadmap phase and relevant current domain specs as its primary context. Archived proposals MUST NOT be used as the primary source of current system behavior. When a refinement changes a prior phase before the next phase begins, later proposals MUST reference the refined current specs and roadmap handoff.

#### Scenario: Proposal starts after a prior phase is archived

- **WHEN** an agent creates a proposal after a previous proposal group has been archived
- **THEN** the new proposal cites the TankWar roadmap phase and current specs that describe completed behavior
- **THEN** archived changes are treated only as historical context

##### Example: phase 2 context source

- **GIVEN** add-local-match-setup-map-voting and refine-map-cycle-fullscreen-gameplay have been archived and frontend-game exists as a current spec
- **WHEN** an agent creates add-node-socket-server
- **THEN** the proposal references tank-game-roadmap phase 2 and frontend-game
- **THEN** the archived build-local-react-game, add-local-match-setup-map-voting, and refine-map-cycle-fullscreen-gameplay changes are used only for historical rationale
- **THEN** the Phase 2 proposal treats roundsPerMap and endless map-cycle voting as the current frontend contract
