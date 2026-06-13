## ADDED Requirements

### Requirement: Roadmap Records Multiplayer Disconnect Continuation Correction

The roadmap SHALL record fix-multiplayer-disconnect-continue-room-cleanup as a Phase 5 corrective bug fix. The recorded Phase 5 behavior MUST state that active player leave or disconnect keeps gameplay running when at least two active players remain, that later ready/map-vote/New Session/match-result thresholds use the current active roster, and that empty gameplay rooms are removed from the Lobby room list.

#### Scenario: Roadmap records continuation behavior

- **WHEN** fix-multiplayer-disconnect-continue-room-cleanup is completed and archived
- **THEN** the Phase 5 roadmap summary records that 3-6 player rooms continue after an active player leaves or disconnects while at least two active players remain
- **THEN** the summary records that two-player or fewer-than-two-active-player rooms become non-playable after an active player leaves or disconnects
- **THEN** the summary records that empty gameplay rooms are removed from the Lobby room list

#### Scenario: Roadmap timeline records the corrective bug fix

- **WHEN** fix-multiplayer-disconnect-continue-room-cleanup is completed and archived
- **THEN** the roadmap timeline records this corrective change after fix-room-exit-disconnect-lobby-return
- **THEN** the timeline entry identifies the fixed behavior as multiplayer disconnect continuation, current active roster thresholds, visible Lobby return, and empty lobby room cleanup
- **THEN** later agents can discover the corrected Phase 5 behavior by reading the roadmap before creating Phase 6 or deployment changes
