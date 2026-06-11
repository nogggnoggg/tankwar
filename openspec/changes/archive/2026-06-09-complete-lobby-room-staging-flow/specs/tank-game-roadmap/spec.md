## ADDED Requirements

### Requirement: Roadmap Tracks Phase 4 Corrective Completion

The roadmap SHALL treat `complete-lobby-room-staging-flow` as corrective Phase 4 work. Phase 5 SHALL remain planned until the served game UI verifies the lobby-first staging flow described by Phase 4.

#### Scenario: Phase 4 remains active during corrective work

- **WHEN** `complete-lobby-room-staging-flow` is proposed or applied
- **THEN** the Phase 4 roadmap row records active corrective work
- **THEN** the Phase 5 roadmap row remains planned
- **THEN** Phase 5 does not depend on unverified lobby behavior

#### Scenario: Corrective archive updates Phase 4 handoff

- **WHEN** `complete-lobby-room-staging-flow` is completed and archived
- **THEN** the Phase 4 roadmap row records completed status
- **THEN** the Phase 4 delivered column names the visible served-app lobby-first flow as delivered behavior
- **THEN** the Phase 5 handoff depends on verified ready-to-start staging rooms with capacity 4, 5, or 6

#### Scenario: Roadmap preserves Phase 5 boundary

- **WHEN** Phase 4 corrective work is planned or applied
- **THEN** the roadmap keeps 4-6 player gameplay, spectator mode, hit-player spectating, match records, and deployment in later phases
- **THEN** Phase 4 completion does not require starting 4-6 player gameplay
