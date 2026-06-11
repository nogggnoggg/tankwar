## ADDED Requirements

### Requirement: Roadmap Records Active-Player New Session Consensus Correction

The roadmap SHALL record the corrected Phase 5 room New Session behavior after this change is completed and archived. Phase 5 current behavior MUST state that multiplayer room New Session is server-authoritative, requires agreement from the active players at request time, does not let a single browser leave into an unsynchronized local session, and excludes pending players and spectators from the agreement threshold.

#### Scenario: Phase 5 summary records New Session consensus

- **WHEN** fix-room-new-session-active-player-consensus is completed and archived
- **THEN** the Phase 5 summary states that room-mode New Session requests require agreement from the current active players
- **THEN** the Phase 5 summary states that pending players and spectators do not count toward the New Session agreement threshold
- **THEN** the Phase 5 summary states that Local Practice keeps its immediate local New Session reset behavior

#### Scenario: Roadmap timeline records the corrective bug fix

- **WHEN** fix-room-new-session-active-player-consensus is completed and archived
- **THEN** the roadmap timeline records this corrective change after fix-partial-room-start-pending-player-join
- **THEN** the timeline entry identifies the fixed behavior as server-authoritative active-player consensus for multiplayer room New Session
