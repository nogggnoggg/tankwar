## ADDED Requirements

### Requirement: Roadmap Tracks Phase 4 Server Player Panel Refinement

The roadmap SHALL record `add-lobby-server-player-panel` as a Phase 4 UX refinement after the archived `separate-lobby-screen-ux` work. Phase 5 SHALL remain planned until the lobby server player panel, compact room list, and updated Phase 4 handoff language are verified.

#### Scenario: Phase 4 records active server player panel refinement

- **WHEN** `add-lobby-server-player-panel` is proposed or applied
- **THEN** the Phase 4 roadmap row records active UX refinement work for `add-lobby-server-player-panel`
- **THEN** the Phase 4 completion standard includes a Server Players panel, status-colored player names, and compact Open Rooms rows
- **THEN** Phase 5 remains planned

#### Scenario: Roadmap clears stale active wording for archived UX work

- **WHEN** `add-lobby-server-player-panel` is applied
- **THEN** the roadmap no longer describes `separate-lobby-screen-ux` as active work
- **THEN** the roadmap delivered column treats `separate-lobby-screen-ux` as archived delivered behavior for independent lobby and staging screens, expanded lobby chat, and debug-only diagnostics
- **THEN** the roadmap identifies `add-lobby-server-player-panel` as the current active Phase 4 refinement

#### Scenario: Server player panel archive updates Phase 4 handoff

- **WHEN** `add-lobby-server-player-panel` is completed and archived
- **THEN** the Phase 4 roadmap row records completed server player panel refinement
- **THEN** the delivered behavior includes the independent lobby screen, expanded chat, Server Players panel, status-colored player names, compact Open Rooms rows, and full-page staging preparation screen
- **THEN** the Phase 5 handoff depends on verified ready-to-start staging rooms with capacity `4`, `5`, or `6` from the refined lobby and independent staging screen

#### Scenario: Phase 5 boundary remains preserved

- **WHEN** Phase 4 server player panel refinement is planned, applied, or archived
- **THEN** the roadmap keeps 4-6 player gameplay, late-join spectators, hit-player spectating, match records, and deployment in later phases
- **THEN** Phase 4 completion does not require starting 4-6 player gameplay
