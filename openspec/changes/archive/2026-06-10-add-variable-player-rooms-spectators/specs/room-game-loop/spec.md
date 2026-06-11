## MODIFIED Requirements

### Requirement: Room Event Contracts

The room game loop SHALL define shared serializable TypeScript event names and payload contracts for Phase 5 room membership, player input, spectator role assignment, room state broadcast, map voting, ready transitions, room errors, and multi-player match completion. Payloads MUST contain only JSON-compatible primitives, arrays, and plain objects. These events SHALL extend the Phase 2 realtime event contract without removing client:hello, server:welcome, server:client-count, client:test-message, or server:test-message.

#### Scenario: Shared room event names are defined

- **WHEN** server and browser room code reference room events
- **THEN** both sides use shared event names for client:join-room, server:room-joined, server:room-state, client:player-input, client:room-ready, client:map-vote, server:match-ended, and server:room-error
- **THEN** neither side duplicates hard-coded room event strings outside the shared contract module

#### Scenario: Room payloads are serializable

- **WHEN** a room payload is copied or serialized
- **THEN** the payload contains only JSON-compatible primitives, arrays, and plain objects
- **THEN** the payload contains no DOM, Canvas, React, Socket.IO socket instance, timer handle, function, class instance, Map object, or Set object

##### Example: core room payload fields

| Payload | Required fields |
| ------- | --------------- |
| ClientJoinRoomPayload | roomId, setup |
| ServerRoomJoinedPayload | roomId, clientId, role, playerId, roomStatus, setup |
| ServerRoomStatePayload | roomId, roomStatus, players, spectators, tick, serverTime, gameState, readyPlayerIds |
| ClientPlayerInputPayload | roomId, input, sequence, sentAt |
| ClientRoomReadyPayload | roomId |
| ClientMapVotePayload | roomId, mapId |
| ServerMatchEndedPayload | roomId, winnerPlayerId, winnerClientId, participants, finalScores, startedAt, endedAt, durationMs, roundsPerMap, endingMapId, mapCycle |
| ServerRoomErrorPayload | code, message, optional roomId |

---
### Requirement: Room Membership And Setup

The server SHALL support in-memory gameplay rooms created from Phase 4 ready-to-start staging rooms with capacity 4, 5, or 6. A gameplay room MUST assign active player slots from staging participants in join order and MUST use the accepted setup snapshot fields: roundsPerMap, selected starting map id, and available map ids. After gameplay starts, additional joins MUST enter spectator mode rather than replacing or adding active player slots.

#### Scenario: Ready staging room creates active player slots

- **WHEN** lobby room Alpha has capacity 4 and participants Alice, Bob, Carol, and Dana in join order
- **WHEN** every participant is ready
- **THEN** the room game loop creates gameplay room Alpha
- **THEN** Alice is assigned p1, Bob is assigned p2, Carol is assigned p3, and Dana is assigned p4
- **THEN** the initial room GameState has status playing, round 1, mapCycle 1, and currentMapId equal to the selected starting map id
- **THEN** all assigned clients receive server:room-state for the same room and same server-controlled GameState

#### Scenario: Capacity determines active player set

- **WHEN** gameplay starts from a capacity 5 staging room
- **THEN** active player ids are p1, p2, p3, p4, and p5
- **THEN** no p6 tank, score, input, ready voter, or map voter is created for that room

#### Scenario: Late join becomes spectator

- **WHEN** room Alpha already has gameplay status playing
- **WHEN** a connected client emits client:join-room for room Alpha
- **THEN** the server joins that client to Alpha as role spectator
- **THEN** server:room-joined contains playerId null for that client
- **THEN** active player slots and the authoritative GameState remain unchanged

#### Scenario: Unsupported setup is normalized

- **WHEN** a staging room starts gameplay with unsupported roundsPerMap or an unsupported selected starting map id
- **THEN** the server normalizes setup using the current supported rounds-per-map values and local map catalog rules
- **THEN** the accepted setup snapshot in room payloads contains a supported roundsPerMap, selected starting map id, and available map ids
- **THEN** the server does not crash from the unsupported setup payload

##### Example: room setup values

| Incoming roundsPerMap | Incoming selected map | Accepted roundsPerMap | Accepted selected map |
| --------------------- | --------------------- | --------------------- | --------------------- |
| 3 | training-yard | 3 | training-yard |
| 7 | crossfire | 7 | crossfire |
| 4 | unknown-map | default supported value | training-yard |

---
### Requirement: Server-Authoritative Game Loop

The room server SHALL own the authoritative GameState for active multiplayer rooms. Assigned player clients SHALL send serialized PlayerInput values, and the server SHALL apply the latest input for each active, non-eliminated player on authoritative ticks. Browser clients in room mode MUST render server room state snapshots and MUST NOT advance the authoritative room GameState locally.

#### Scenario: Player input drives server state for every active slot

- **WHEN** a capacity 6 room is playing
- **WHEN** p1 through p6 each have a latest PlayerInput value with positive sequence numbers
- **THEN** the server stores each input by player id
- **THEN** the next authoritative tick applies the latest input for p1 through p6
- **THEN** the server broadcasts server:room-state with an increased tick value and the updated GameState

#### Scenario: Spectator input does not mutate room state

- **WHEN** a connected spectator emits client:player-input for room Alpha
- **THEN** the server ignores or rejects that input with server:room-error
- **THEN** the authoritative GameState for room Alpha remains unchanged by that payload

#### Scenario: Eliminated player input does not affect current round

- **WHEN** p2 has roundStatus spectating after being hit in the current round
- **WHEN** p2 emits client:player-input before the round ends
- **THEN** the server does not move p2 tank or create p2 projectiles
- **THEN** the authoritative tick continues for remaining active tanks

#### Scenario: Ended room ignores gameplay input

- **WHEN** room Alpha has room status ended
- **WHEN** an assigned client emits client:player-input for room Alpha
- **THEN** the server does not apply that input to the room GameState
- **THEN** no additional gameplay tick resumes for that room

#### Scenario: Server loop uses deterministic game helpers

- **WHEN** a room tick applies the same previous GameState, same latest player inputs, same active player set, and same elapsed milliseconds twice in a test-controlled loop
- **THEN** both resulting GameState values are equivalent
- **THEN** the server tick does not depend on React component state, DOM keyboard events, Canvas drawing state, browser animation frames, or client wall-clock authority

---
### Requirement: Room Round And Map-Cycle Flow

The room game loop SHALL preserve map-cycle gameplay contracts while controlling transitions on the server for 4, 5, and 6 active player slots. A hit SHALL eliminate only the target player from the current round and award one point to the shooter. A non-final round requires every assigned player slot to be ready before the next same-map round starts. A tied final round within a map cycle requires map voting before the next map cycle starts. Scores SHALL be cumulative across map cycles until match completion.

#### Scenario: Hit eliminates target and continues round

- **WHEN** p1 projectile hits p2 during a capacity 4 playing round
- **THEN** p1 score increases by one
- **THEN** p2 roundStatus becomes spectating for the current round
- **THEN** p1, p3, and p4 remain active if their tanks were alive before the hit
- **THEN** the room remains playing while at least two active tanks remain

#### Scenario: Non-final round waits for every player slot ready

- **WHEN** a capacity 4 room is round-over after round 1 of 3
- **WHEN** only p1, p2, and p3 emit client:room-ready
- **THEN** the server keeps the room in round-over
- **WHEN** p4 emits client:room-ready
- **THEN** the server starts round 2 on the same current map
- **THEN** cumulative scores are preserved and active projectiles are removed

#### Scenario: Tied completed map cycle enters map voting

- **WHEN** a projectile hit completes the final configured round of a capacity 5 room map cycle
- **WHEN** cumulative top scores are tied after the hit
- **THEN** the room does not emit server:match-ended
- **THEN** the server transitions the authoritative GameState to map-vote
- **THEN** map voting uses the room's available map ids and assigned player ids as required voters

#### Scenario: Map vote starts next tied-cycle map

- **WHEN** a capacity 5 room is in map-vote status after a tied completed map cycle
- **WHEN** p1, p2, p3, p4, and p5 emit valid client:map-vote payloads
- **THEN** the server resolves the map vote using the existing unique-winner and injected tie-breaker semantics
- **THEN** the selected map becomes currentMapId
- **THEN** round resets to 1, mapCycle increments by 1, scores are preserved, tanks spawn from the selected map, and projectiles are removed

#### Scenario: Invalid room transition command is rejected

- **WHEN** a client emits client:room-ready or client:map-vote for a room state where that command is not valid
- **THEN** the server ignores or rejects the command with server:room-error
- **THEN** the room does not skip required ready or voting conditions

---
### Requirement: Match Completion Event

The room game loop SHALL complete a multiplayer match at a map-cycle boundary when cumulative scores have a unique leader. The server MUST emit exactly one server:match-ended payload per completed room match. The payload SHALL contain room, timing, final score, ranked participant, winner, rounds-per-map, ending map, and map-cycle information required by the Phase 6 match-records handoff. Phase 5 SHALL NOT persist the match result.

#### Scenario: Unique leader at map-cycle boundary ends match

- **WHEN** a projectile hit completes the final configured round of a capacity 6 room map cycle
- **WHEN** p5 has the unique highest cumulative score after the hit
- **THEN** the server sets room status to ended
- **THEN** the server emits server:match-ended exactly once to clients and spectators in that room
- **THEN** the payload identifies winnerPlayerId, winnerClientId, roomId, startedAt, endedAt, durationMs, finalScores, participants, roundsPerMap, endingMapId, and mapCycle
- **THEN** the room stops accepting gameplay input

#### Scenario: Match end payload duration is derived from server timestamps

- **WHEN** a room match starts at 2026-06-08T10:00:00.000Z
- **WHEN** the same room match ends at 2026-06-08T10:02:15.250Z
- **THEN** the server:match-ended payload contains startedAt equal to 2026-06-08T10:00:00.000Z
- **THEN** the payload contains endedAt equal to 2026-06-08T10:02:15.250Z
- **THEN** the payload contains durationMs equal to 135250

#### Scenario: Ranked participants include every player slot

- **WHEN** a capacity 4 match ends with final scores p1=3, p2=1, p3=3, and p4=0
- **THEN** participants contains p1, p2, p3, and p4
- **THEN** participants are ordered by score descending with tied players sharing the same placement value
- **THEN** finalScores contains exactly p1, p2, p3, and p4

#### Scenario: Completed match is not persisted in Phase 5

- **WHEN** a room match emits server:match-ended
- **THEN** the server does not write the match result to a database, file, or external service
- **THEN** persistence remains the responsibility of the later match-records capability

---
### Requirement: Disconnect And Room Cleanup

The room server SHALL handle room socket disconnects without leaving player slots, spectator records, active gameplay loops, or room state broadcasts running for rooms that cannot continue. Disconnect handling MUST preserve server stability, MUST release any player slot or spectator record owned by the disconnected socket, and MUST broadcast the resulting room status to remaining connected clients when any remain connected. Abrupt browser exits that do not deliver a client-side lifecycle disconnect SHALL still be cleaned through Socket.IO disconnect or heartbeat timeout processing.

#### Scenario: Assigned player disconnect abandons active match

- **WHEN** room Alpha has assigned player slots p1, p2, p3, and p4 with status playing
- **WHEN** one assigned room socket disconnects
- **THEN** the server releases the player slot assigned to that socket
- **THEN** the server stops authoritative tick advancement for that room
- **THEN** room status becomes abandoned
- **THEN** any remaining assigned client or spectator receives server:room-state reflecting abandoned status and current assigned players

#### Scenario: Spectator disconnect leaves gameplay unchanged

- **WHEN** room Alpha has status playing and spectator Eve is connected
- **WHEN** Eve disconnects
- **THEN** the server removes Eve from Alpha spectator records
- **THEN** active player slots remain unchanged
- **THEN** the authoritative GameState for Alpha remains unchanged
- **THEN** gameplay timers continue when the room is otherwise playable

#### Scenario: Browser page exit reaches room disconnect cleanup

- **WHEN** a browser has joined room Alpha as player or spectator
- **WHEN** the browser dispatches pagehide or beforeunload and the room client disconnects its socket
- **THEN** the server processes that room socket through the normal disconnect cleanup path
- **THEN** player slot or spectator membership owned by that socket is released
- **THEN** repeated lifecycle events do not leave duplicate room records

#### Scenario: Empty room releases resources

- **WHEN** every player and spectator in room Alpha has disconnected or timed out
- **THEN** the server stops any active loop for room Alpha
- **THEN** the server removes room Alpha from the active room registry or marks it eligible for immediate cleanup
- **THEN** later room ticks do not broadcast state for room Alpha
- **THEN** a later join for room Alpha starts from fresh room state rather than inheriting disconnected player or spectator data

---
### Requirement: Browser Room Client Mode

The browser frontend SHALL expose a room mode for lobby-started multiplayer play while preserving the existing local-only game. In room mode, the browser SHALL track whether it is an active player or spectator, display room id and role, send keyboard input only for an assigned player slot, render the latest server room GameState, and display match ended state from the server. Each active room client SHALL use the same local WASD and Space control profile regardless of assigned player id.

#### Scenario: Browser joins gameplay as active player

- **WHEN** a player reaches gameplay through a ready-to-start staging room
- **THEN** after server:room-joined, the UI shows room id Alpha, role player, and the assigned player slot p1 through p6
- **THEN** the browser sends PlayerInput only for its assigned player slot

#### Scenario: Room client controls are slot-independent

- **WHEN** the browser is in room mode for room Alpha
- **WHEN** the server has assigned that browser to player slot p5
- **WHEN** the local user presses W, A, S, D, or Space
- **THEN** the browser sends a client:player-input payload containing the matching PlayerInput intent for p5
- **THEN** the local user can move, turn, and fire the assigned room tank without pressing Arrow keys or Enter

##### Example: room client input profile

| Local key | PlayerInput field |
| --------- | ----------------- |
| W | moveForward |
| S | moveBackward |
| A | turnLeft |
| D | turnRight |
| Space | fire |

#### Scenario: Browser joins gameplay as spectator

- **WHEN** a browser joins room Alpha after gameplay has started
- **THEN** after server:room-joined, the UI shows room id Alpha and role spectator
- **THEN** the browser renders server room state snapshots
- **THEN** the browser does not send gameplay input, ready, or map-vote commands for that spectator connection

#### Scenario: Browser renders server-controlled game state

- **WHEN** the browser is in room mode and receives server:room-state
- **THEN** the Canvas renders the GameState from that payload
- **THEN** the browser room mode does not call the local animation-frame update loop to mutate the authoritative room GameState

#### Scenario: Local-only game remains usable without realtime room

- **WHEN** the app is served from a frontend-only development server or no room has been joined
- **THEN** the existing pre-match setup and local keyboard gameplay remain usable
- **THEN** the absence of room events does not throw an uncaught React runtime error
- **THEN** same-window local-only gameplay still maps player two controls to ArrowUp, ArrowDown, ArrowLeft, ArrowRight, and Enter

#### Scenario: Match ended state is visible in the browser

- **WHEN** the browser receives server:match-ended for its current room
- **THEN** the UI shows the winner, ranked participant results, final scores, room id, and duration from the payload
- **THEN** room input controls no longer send gameplay input for that ended room

---
### Requirement: Room Game Loop Verification

The project SHALL include automated and manual verification for Phase 5 room gameplay. Automated tests MUST cover real Socket.IO room membership with four to six clients, player slot assignment, server-authoritative input application, room state broadcast, ready transitions, hit-player spectating, tied map-cycle voting, ranked match end payload, assigned room socket disconnect cleanup, spectator disconnect cleanup, and empty room resource cleanup.

#### Scenario: Automated room tests use four to six Socket.IO clients

- **WHEN** the test command runs
- **THEN** tests start the realtime server on an ephemeral local port
- **THEN** four Socket.IO clients can start gameplay from a capacity 4 ready staging room
- **THEN** five Socket.IO clients can start gameplay from a capacity 5 ready staging room
- **THEN** six Socket.IO clients can start gameplay from a capacity 6 ready staging room
- **THEN** tests verify assigned player slots, room state broadcasts, input-driven authoritative state changes, assigned socket disconnect cleanup, slot release, and empty room cleanup

#### Scenario: Automated tests verify spectator flow

- **WHEN** the test command runs
- **THEN** tests join an additional client after gameplay starts
- **THEN** tests verify that client receives role spectator and playerId null
- **THEN** tests verify spectator input, ready, and map-vote commands do not mutate room gameplay
- **THEN** tests verify spectator disconnect leaves active gameplay state unchanged

#### Scenario: Automated tests verify match completion payload

- **WHEN** the test command runs
- **THEN** tests drive or construct a room state that completes a map cycle with a unique score leader
- **THEN** tests verify server:match-ended is emitted exactly once
- **THEN** tests verify the payload contains winnerPlayerId, winnerClientId, participants, finalScores, startedAt, endedAt, durationMs, roundsPerMap, endingMapId, and mapCycle

#### Scenario: Build verifies shared room contracts

- **WHEN** the build command runs
- **THEN** TypeScript validates shared room event types, server room modules, browser room client modules, and imports from the existing game modules
- **THEN** Vite builds the React frontend successfully

#### Scenario: Browser smoke verifies multiplayer room play

- **WHEN** the built app is served through the realtime server
- **WHEN** four browser tabs fill a room through the lobby flow and mark ready
- **THEN** all tabs show connected realtime status, the same room id, distinct assigned player slots, and server-controlled gameplay state
- **THEN** input from at least one tab affects the server-broadcast GameState
- **THEN** a fifth browser joining the same room shows spectator mode
- **THEN** completing the configured match displays the ranked match ended result to players and spectators

---
### Requirement: Room Game Loop Staging Boundary

The room game loop SHALL consume lobby room staging only after the room is full and every participant is ready. Partial staging rooms MUST NOT create multiplayer GameState values, MUST NOT start authoritative gameplay ticks, and MUST NOT assign player slots before the ready-to-start condition is met. Once ready-to-start is reached in Phase 5, the room game loop SHALL convert that staging room into 4, 5, or 6 player gameplay.

#### Scenario: Partial staging does not start gameplay

- **WHEN** a staging room with capacity 4 has three participants and all three participants are ready
- **THEN** the staging room status remains waiting
- **THEN** the room game loop does not create a GameState for that room
- **THEN** the room game loop does not start authoritative ticks for that room

#### Scenario: Ready-to-start staging starts Phase 5 gameplay

- **WHEN** a staging room with capacity 4 has four participants and all four participants are ready
- **THEN** the staging room status becomes ready-to-start
- **THEN** the room game loop creates a multiplayer GameState for that room
- **THEN** the room game loop starts authoritative ticks for that room

#### Scenario: Phase 5 replaces p1 and p2 gameplay boundary for lobby rooms

- **WHEN** lobby-started room gameplay begins in Phase 5
- **THEN** it uses the capacity-derived player ids for that room
- **THEN** it does not restrict lobby-started gameplay to p1 and p2 only
- **THEN** Local Practice remains the separate p1 and p2-only browser-local flow

---
### Requirement: Room Game Loop Handoff Verification

The project SHALL verify that Phase 5 starts gameplay only from completed staging handoff and that the completed multiplayer result shape is available for Phase 6 match-records work.

#### Scenario: Tests reject accidental partial game loop start

- **WHEN** automated tests drive a four-player staging room with only three ready participants
- **THEN** no server:room-state gameplay payload with a GameState is emitted for that staging room
- **THEN** no authoritative tick timer is started for that staging room

#### Scenario: Tests verify completed staging starts gameplay

- **WHEN** automated tests drive a four-player staging room to full ready-to-start state
- **THEN** server:room-state gameplay payloads are emitted for that room
- **THEN** authoritative ticks can advance the room GameState
- **THEN** active player slots are p1, p2, p3, and p4

#### Scenario: Match-records handoff uses multiplayer result

- **WHEN** a Phase 5 room match emits server:match-ended
- **THEN** the payload contains participant results for every assigned player slot
- **THEN** the payload contains enough room, timing, score, winner, rounds-per-map, ending-map, and map-cycle data for the later match-records capability
- **THEN** later match-records work does not need the old 1v1-only loser field to persist multiplayer results
