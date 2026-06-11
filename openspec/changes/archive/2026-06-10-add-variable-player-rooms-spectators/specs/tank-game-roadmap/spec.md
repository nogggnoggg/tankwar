## ADDED Requirements

### Requirement: Roadmap Records Phase 5 Multiplayer Completion

The roadmap SHALL record add-variable-player-rooms-spectators as the Phase 5 change that converts verified Phase 4 staging rooms into 4/5/6-player gameplay with spectator flows. When Phase 5 is completed and archived, the roadmap MUST update the Phase 5 status, delivered behavior, required current specs for later phases, and Phase 6 handoff to use the multiplayer result shape from the variable-player-rooms-spectators capability.

#### Scenario: Phase 5 completion updates roadmap row

- **WHEN** add-variable-player-rooms-spectators is completed and archived
- **THEN** the Phase 5 roadmap row records completed status
- **THEN** the delivered behavior names 4/5/6-player server-authoritative gameplay, capacity-derived player slots, late-join spectators, hit-player round spectating, and ranked multiplayer match-ended payloads
- **THEN** the Phase 6 handoff identifies the ranked multiplayer result shape as the source for match-record persistence

#### Scenario: Later phases read multiplayer gameplay spec

- **WHEN** add-variable-player-rooms-spectators is completed and archived
- **THEN** the Required Current Specs By Phase table lists openspec/specs/variable-player-rooms-spectators/spec.md for Phase 6
- **THEN** the Required Current Specs By Phase table lists openspec/specs/variable-player-rooms-spectators/spec.md for Phase 7
- **THEN** later agents read the multiplayer gameplay spec instead of deriving Phase 5 behavior from archived change artifacts

#### Scenario: Phase 5 preserves Phase 6 boundary

- **WHEN** Phase 5 is completed
- **THEN** match persistence remains planned for add-match-records
- **THEN** Phase 5 does not write match results to a database, file, or external service
- **THEN** Phase 5 provides enough match result data for Phase 6 to persist one completed multiplayer match record per match

#### Scenario: Phase 5 preserves deployment boundary

- **WHEN** Phase 5 is completed
- **THEN** deployment remains planned for deploy-zeabur after match records
- **THEN** Phase 5 does not require Zeabur configuration, public URL binding, database provisioning, or online stability validation
