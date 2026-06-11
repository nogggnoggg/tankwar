## ADDED Requirements

### Requirement: Roadmap Records Partial-Start Phase 5 Correction

The roadmap SHALL record the corrected Phase 5 multiplayer behavior after this change is completed and archived. Phase 5 current behavior MUST state that capacity is the maximum player count, rooms can start with at least two ready current participants, late joiners enter pending-player state while capacity remains open, pending players automatically join at the next round or next map-cycle start, and only over-capacity late joiners enter pure spectator state.

#### Scenario: Phase 5 summary records capacity as maximum

- **WHEN** fix-partial-room-start-pending-player-join is completed and archived
- **THEN** the Phase 5 summary states that room capacity 4, 5, or 6 is the maximum active player slots
- **THEN** the Phase 5 summary states that gameplay can start when at least two current participants are present and every current participant is ready
- **THEN** the Phase 5 summary does not state that a room must be full before gameplay starts

#### Scenario: Phase 5 summary records pending player joins

- **WHEN** fix-partial-room-start-pending-player-join is completed and archived
- **THEN** the Phase 5 summary states that a late joiner enters pending-player state while active plus pending occupancy is below capacity
- **THEN** the Phase 5 summary states that pending players watch the current round without input, ready, or map vote authority
- **THEN** the Phase 5 summary states that pending players automatically become active players at the next round or next map-cycle start
- **THEN** the Phase 5 summary states that over-capacity late joiners enter spectator state

#### Scenario: Phase 6 handoff uses corrected participant result semantics

- **WHEN** Phase 6 match-records work reads the roadmap after this change is archived
- **THEN** the Phase 6 handoff identifies the ranked multiplayer match-ended payload as the persistence source
- **THEN** the handoff states that promoted active players are included in participants and finalScores
- **THEN** the handoff states that pending players not promoted before match completion are excluded from participants and finalScores

#### Scenario: Roadmap timeline records the corrective change

- **WHEN** fix-partial-room-start-pending-player-join is completed and archived
- **THEN** the roadmap timeline records this corrective change after add-variable-player-rooms-spectators
- **THEN** the timeline entry identifies the fixed behavior as partial room start, pending late-player promotion, over-capacity spectator joins, browser handoff, and non-hoster exit cleanup
- **THEN** later agents can discover the corrected Phase 5 behavior by reading the roadmap before creating Phase 6 or deployment changes
