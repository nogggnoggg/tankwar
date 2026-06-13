## ADDED Requirements

### Requirement: Room Match Completion Persists Match Record

The room game loop SHALL persist one match record when a server-authoritative multiplayer room reaches match completion and emits `server:match-ended`. Persistence MUST use the same ranked result payload as the emitted match-ended event. Persistence MUST NOT change the room status transition, the emitted match-ended payload, active-player cleanup rules, pending-player exclusion rules, spectator delivery rules, or New Session consensus behavior.

#### Scenario: Match completion saves the emitted result

- **WHEN** room Alpha completes a map cycle with a unique winner
- **THEN** the room game loop emits `server:match-ended` exactly once
- **THEN** the room game loop passes the same roomId, winnerPlayerId, winnerClientId, participants, finalScores, startedAt, endedAt, durationMs, roundsPerMap, endingMapId, and mapCycle values to the match records repository
- **THEN** the persisted record can be read through the recent match records contract

#### Scenario: Persistence failure does not block match end

- **WHEN** room Alpha reaches match completion
- **WHEN** the match records repository cannot write the record
- **THEN** Alpha still transitions to ended room status
- **THEN** Alpha still emits `server:match-ended` to active players, pending players, and spectators in that room
- **THEN** the failed write does not resume gameplay ticks or require another ready or map-vote command

#### Scenario: Duplicate completion path does not duplicate records

- **WHEN** room Alpha has already persisted a record for a completed match
- **WHEN** the room completion handling is invoked again for the same match result
- **THEN** the match records repository keeps exactly one record for that deterministic recordId
- **THEN** the room game loop does not emit a second authoritative match result for clients

#### Scenario: Local Practice remains outside room records

- **WHEN** a browser completes a Local Practice map cycle or local-only flow
- **THEN** no room game loop match record is created
- **THEN** recent multiplayer match records remain unchanged by Local Practice

##### Example: room completion record handoff

| Match-ended value | Persisted record value |
| ----------------- | ---------------------- |
| roomId alpha | roomId alpha |
| winnerPlayerId p3 | winnerPlayerId p3 |
| participants p3,p1,p2 | participants p3,p1,p2 |
| finalScores p3=4,p1=2,p2=1 | finalScores p3=4,p1=2,p2=1 |
| endingMapId fortress-grid | endingMapId fortress-grid |
| mapCycle 2 | mapCycle 2 |
