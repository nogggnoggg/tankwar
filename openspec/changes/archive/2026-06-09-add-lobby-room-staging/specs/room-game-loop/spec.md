## ADDED Requirements

### Requirement: Room Game Loop Staging Boundary

The room game loop SHALL remain separate from lobby room staging until the multi-player gameplay phase changes the game model. Phase 4 ready-to-start staging rooms MUST NOT create 4-6 player `GameState` values, MUST NOT start authoritative gameplay ticks, and MUST NOT reuse the Phase 3 two-player `p1` and `p2` assignment as a 4-6 player model.

#### Scenario: Ready-to-start staging does not start gameplay in Phase 4

- **WHEN** a staging room with capacity `4` has four participants and all participants are ready
- **THEN** the staging room status becomes ready-to-start
- **THEN** the room game loop does not create a `GameState` for that room
- **THEN** the room game loop does not start authoritative ticks for that room

#### Scenario: Phase 3 game loop keeps p1 and p2 boundary

- **WHEN** the existing Phase 3 room game loop is used for a gameplay room
- **THEN** it continues to operate on the current `p1` and `p2` player ids
- **THEN** it does not accept 4, 5, or 6 active player slots until the variable-player gameplay phase changes the game model

#### Scenario: Phase 5 consumes staging handoff

- **WHEN** `add-variable-player-rooms-spectators` is proposed or applied
- **THEN** it reads the lobby room staging spec as the source for room capacity, participants, and ready-to-start handoff
- **THEN** it owns the changes required to convert ready-to-start staging rooms into 4-6 player gameplay rooms

---
### Requirement: Room Game Loop Handoff Verification

The project SHALL verify that Phase 4 staging does not accidentally start the current two-player game loop for 4-6 player rooms.

#### Scenario: Tests reject accidental 4-6 game loop start

- **WHEN** automated tests drive a four-player staging room to ready-to-start
- **THEN** no Phase 3 `server:room-state` gameplay payload with a `GameState` is emitted for that staging room
- **THEN** no authoritative tick timer is started for that staging room

#### Scenario: Existing 1v1 room game loop tests remain scoped

- **WHEN** existing Phase 3 room game loop tests run
- **THEN** they continue to verify the current two-player p1 and p2 game loop behavior
- **THEN** those tests do not assert 4-6 player gameplay behavior before the variable-player gameplay phase
