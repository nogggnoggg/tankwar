## MODIFIED Requirements

### Requirement: Multi-Player Round Flow And Match Result

A multiplayer round SHALL end when one active tank remains or no active tanks remain. A non-final round in the current map cycle SHALL wait for every current active player slot to ready before the next same-map round starts. A completed map cycle SHALL end the match only when final scores for the current active roster have a unique leader. If the highest score is tied, the room MUST enter map voting and use current active player slots as required voters. The match-ended payload MUST contain a ranked multi-player result shape derived from players that remain active in the match at completion.

#### Scenario: Last active tank wins the round

- **WHEN** capacity 5 room Alpha is playing round 2 of 3
- **WHEN** hits leave p4 as the only active tank
- **THEN** the authoritative GameState status becomes round-over
- **THEN** roundWinnerId is p4
- **THEN** the room stops advancing tank movement, reload timers, and projectiles until the next transition condition is met

#### Scenario: Non-final round waits for current active player slots ready

- **WHEN** capacity 4 room Alpha is round-over on round 1 of 3
- **WHEN** Alpha's current active roster is p1, p3, and p4 because p2 left during gameplay
- **WHEN** only p1 and p3 emit client:room-ready
- **THEN** the room remains round-over
- **WHEN** p4 emits client:room-ready
- **THEN** the server starts round 2 on the same map
- **THEN** p1, p3, and p4 are active for the new round
- **THEN** p2 is not required to ready and is not restored as an active tank

#### Scenario: Tied top score enters map voting

- **WHEN** capacity 4 room Alpha completes the final round of a map cycle
- **WHEN** Alpha's current active roster is p1, p3, and p4 because p2 left during gameplay
- **WHEN** p1 and p3 are tied for highest score
- **THEN** the room does not emit server:match-ended
- **THEN** the authoritative GameState status becomes map-vote
- **THEN** required map voters are p1, p3, and p4

#### Scenario: Unique score leader emits ranked result

- **WHEN** capacity 6 room Alpha completes the final round of a map cycle
- **WHEN** p5 has the unique highest final score among the current active roster
- **THEN** the server sets room status to ended
- **THEN** server:match-ended is emitted exactly once
- **THEN** the payload identifies winnerPlayerId p5
- **THEN** the payload includes finalScores and participant results for the current active roster ordered by score descending

##### Example: ranked result ordering after a departure

| Player | Presence at completion | Final score | Expected placement |
| ------ | ---------------------- | ----------- | ------------------ |
| p5 | active | 4 | 1 |
| p1 | active | 2 | 2 |
| p3 | active | 2 | 2 |
| p4 | active | 0 | 4 |
| p2 | departed | 3 | excluded |
| p6 | departed | 0 | excluded |

#### Scenario: Departed active player is excluded from later match result

- **WHEN** p2 leaves room Alpha during gameplay
- **WHEN** Alpha later emits server:match-ended
- **THEN** p2 is absent from match-ended participants
- **THEN** p2 is absent from finalScores
- **THEN** remaining participant placements are computed from the current active roster
