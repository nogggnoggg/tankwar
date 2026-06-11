## ADDED Requirements

### Requirement: Roadmap Tracks Phase 4 Lobby UX Refinement

The roadmap SHALL record `separate-lobby-screen-ux` as a Phase 4 corrective refinement after `complete-lobby-room-staging-flow`. Phase 5 SHALL remain planned until the independent lobby screen, independent staging screen, expanded chat panel, and debug-only diagnostics behavior are verified.

#### Scenario: Phase 4 records active UX corrective work

- **WHEN** `separate-lobby-screen-ux` is proposed or applied
- **THEN** the Phase 4 roadmap row records active UX corrective work
- **THEN** the Phase 4 completion standard includes independent lobby and staging screens
- **THEN** Phase 5 remains planned

#### Scenario: UX corrective archive updates Phase 4 handoff

- **WHEN** `separate-lobby-screen-ux` is completed and archived
- **THEN** the Phase 4 roadmap row records completed lobby UX refinement
- **THEN** the delivered behavior includes a lobby-first independent screen, a full-page staging preparation screen, expanded lobby chat, and debug-only diagnostics
- **THEN** the Phase 5 handoff depends on verified ready-to-start staging rooms with capacity `4`, `5`, or `6` from the independent staging screen

#### Scenario: Phase 5 boundary remains preserved

- **WHEN** Phase 4 UX corrective work is planned, applied, or archived
- **THEN** the roadmap keeps 4-6 player gameplay, late-join spectators, hit-player spectating, match records, and deployment in later phases
- **THEN** Phase 4 completion does not require starting 4-6 player gameplay
