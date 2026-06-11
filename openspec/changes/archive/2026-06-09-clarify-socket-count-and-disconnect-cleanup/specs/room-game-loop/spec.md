## MODIFIED Requirements

### Requirement: Disconnect And Room Cleanup

The room server SHALL handle room socket disconnects without leaving assigned slots, active gameplay loops, or room state broadcasts running for rooms that no longer have two assigned players. Disconnect handling MUST preserve server stability, MUST release any slot owned by the disconnected room socket, and MUST broadcast the resulting room status to remaining assigned clients when any remain connected. Abrupt browser exits that do not deliver a client-side lifecycle disconnect SHALL still be cleaned through Socket.IO disconnect or heartbeat timeout processing.

#### Scenario: Assigned player disconnects during active match

- **WHEN** a room has assigned `p1` and `p2` clients and status `playing`
- **WHEN** one assigned room socket disconnects
- **THEN** the server clears the player slot assigned to that socket
- **THEN** the server stops authoritative tick advancement for that room
- **THEN** the room status becomes `abandoned` or returns to waiting with the missing player slot cleared
- **THEN** any remaining assigned client receives `server:room-state` reflecting the changed room status and current assigned players

#### Scenario: Browser page exit reaches room disconnect cleanup

- **WHEN** a browser has joined room `alpha`
- **WHEN** the browser dispatches `pagehide` or `beforeunload` and the room client disconnects its socket
- **THEN** the server processes that room socket through the normal disconnect cleanup path
- **THEN** the assigned player slot for that socket is released
- **THEN** room `alpha` does not keep advancing authoritative ticks as a two-player active match

#### Scenario: Empty room releases resources

- **WHEN** every client assigned to room `alpha` has disconnected or timed out
- **THEN** the server stops any active loop for room `alpha`
- **THEN** the server removes room `alpha` from the active room registry or marks it eligible for immediate cleanup
- **THEN** later room ticks do not broadcast state for room `alpha`
- **THEN** a later join for room `alpha` starts from a fresh room assignment rather than inheriting disconnected player data

#### Scenario: Unassigned socket disconnect does not mutate room state

- **WHEN** a connected socket is not assigned to room `alpha`
- **WHEN** that socket disconnects
- **THEN** the server does not clear `p1` or `p2` for room `alpha`
- **THEN** the authoritative `GameState` for room `alpha` is not mutated by that unassigned socket disconnect

---
### Requirement: Room Game Loop Verification

The project SHALL include automated and manual verification for Phase 3 room gameplay. Automated tests MUST cover real Socket.IO room membership with two clients, player slot assignment, server-authoritative input application, room state broadcast, ready transitions, tied map-cycle voting, match end payload, assigned room socket disconnect cleanup, slot release, and empty room resource cleanup.

#### Scenario: Automated room tests use two Socket.IO clients

- **WHEN** the test command runs
- **THEN** tests start the realtime server on an ephemeral local port
- **THEN** at least two Socket.IO clients join the same room
- **THEN** tests verify assigned `p1` and `p2` slots, room state broadcasts, input-driven authoritative state changes, assigned socket disconnect cleanup, slot release, and empty room cleanup

#### Scenario: Automated tests verify match completion payload

- **WHEN** the test command runs
- **THEN** tests drive or construct a room state that completes a map cycle with a non-tied final score
- **THEN** tests verify `server:match-ended` is emitted exactly once
- **THEN** tests verify the payload contains winner, loser, room, startedAt, endedAt, durationMs, finalScores, roundsPerMap, endingMapId, and mapCycle

#### Scenario: Build verifies shared room contracts

- **WHEN** the build command runs
- **THEN** TypeScript validates shared room event types, server room modules, browser room client modules, and imports from the existing game modules
- **THEN** Vite builds the React frontend successfully

#### Scenario: Browser smoke verifies two-tab room play

- **WHEN** the built app is served through the realtime server
- **WHEN** two browser tabs join the same room
- **THEN** both tabs show connected realtime status, the same room id, distinct assigned player slots, and server-controlled gameplay state
- **THEN** input from at least one tab affects the server-broadcast `GameState`
- **THEN** completing the configured match displays the match ended result in both tabs

#### Scenario: Browser smoke verifies room page close cleanup

- **WHEN** the built app is served through the realtime server
- **WHEN** two browser tabs join the same room
- **WHEN** one tab is closed or navigates away and its room socket disconnects
- **THEN** the remaining tab receives room state that no longer represents a two-player active match
- **THEN** closing the remaining tab removes or immediately deactivates the empty room after disconnect processing
