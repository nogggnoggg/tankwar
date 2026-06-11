# TankWar Learning Roadmap Specification

## Purpose

This spec is the long-lived roadmap and current frontend behavior specification for staged TankWar development. It defines proposal sequencing, learning focus, phase handoff, the project timeline, artifact responsibilities, and the current local browser frontend contracts that Phase 2 and later phases must inherit.

The project intentionally consolidates the former `frontend-game` current spec into this roadmap. `openspec/specs/frontend-game/spec.md` is no longer a current source of truth; archived `frontend-game` specs remain historical context only.

## Roadmap

| Order | Proposal Group | Status | Learning Focus | Depends On | Completion Standard | Delivered | Handoff To Next Phase |
| ----- | -------------- | ------ | -------------- | ---------- | ------------------- | --------- | --------------------- |
| 0 | `define-tankwar-learning-roadmap` | completed | Spectra roadmap governance and handoff rules | PRD source material and initial Spectra setup | `tank-game-roadmap` defines proposal order, handoff rules, and artifact responsibilities | Long-lived roadmap spec exists under `openspec/specs/tank-game-roadmap/spec.md` | Later proposals use this roadmap as their sequencing and handoff source |
| 1 | `build-local-react-game` | completed | React, TypeScript, Canvas, and local game state architecture | Roadmap phase 0 completed | Local React/Vite app runs a keyboard-controlled local 1v1 tank game with separated game state, update, collision, and render modules | Local React/Vite app, Canvas renderer, keyboard input, serializable `PlayerInput` and `GameState`, deterministic update, collision, projectile combat, scoring, round reset, and the original Phase 1 match-over flow were implemented | Phase 1 behavior is historical baseline; Phase 1.5 refined the active local lifecycle before Phase 2 begins |
| 1.5 | `add-local-match-setup-map-voting` / `refine-map-cycle-fullscreen-gameplay` | completed | Frontend state machine, match setup, map catalog, local map voting, and fullscreen gameplay UI | Phase 1 completed with local frontend/game modules | Local frontend lets players choose 3/5/7 rounds per map before play; each map cycle plays a fixed N rounds on the selected map; map voting occurs only after a completed map cycle; tied highest-vote maps resolve through an injected random tie-breaker; the active local flow continues without match-over or final winner state | Implemented: fullscreen gameplay-first shell with overlay HUD/setup/round-over/map-vote controls, serializable `MatchConfig.roundsPerMap`, `MapDefinition`, and `MapVoteState`, local map catalog with `training-yard` and `crossfire`, deterministic map-cycle tests, render no-mutation tests, and browser layout verification | Phase 2 must use the refined `roundsPerMap`, `mapCycle`, `MapDefinition`, and `MapVoteState` contracts recorded in this spec; Socket.IO events should model setup, playing, round-over, map-vote, and next map cycle without relying on superseded `totalRounds`, per-round map voting, match-over, or winner identity behavior |
| 1.6 | `add-pre-match-map-selection` | completed | Pre-match setup UX, map catalog visibility, and selected starting map flow | Phase 1.5 completed with local map catalog containing `training-yard` and `crossfire` plus post-map-cycle voting | Pre-match setup shows the available local maps before gameplay, lets the user choose the starting map, starts round 1 on the selected map, and preserves the existing post-map-cycle map voting behavior; no database or remote map loading is introduced | Implemented: pre-match setup renders starting-map choices from the local map catalog, shows `training-yard` and `crossfire` with name and difficulty, passes selected `MapId` through the match start contract, keeps unsupported setup values in pre-match, and verifies Crossfire can start the first map cycle through Vitest, build, and browser checks | Phase 2 must treat selected starting map as part of local setup/session state in addition to `roundsPerMap`, map catalog, map vote, and map-cycle contracts |
| 2 | `add-node-socket-server` | completed | Node.js, Express, Socket.IO connection, and event contract basics | Phase 1.6 completed with explicit pre-match starting-map selection, fullscreen local map-cycle behavior, `MatchConfig.roundsPerMap`, `MapDefinition`, `MapVoteState`, `mapCycle` lifecycle, and injected map-vote tie-breaker recorded in this spec | Local server serves the app and two browser tabs can connect, disconnect, and exchange test Socket.IO events | Implemented: local Node.js Express server serving built `dist`, same-origin Socket.IO endpoint, shared realtime event contract module, browser realtime status UI, `client:hello` setup snapshot with `roundsPerMap`, selected starting map id, and available map ids, `server:welcome`, `server:client-count` as Socket.IO socket-count status, and Phase 2 test message exchange verified by Vitest and browser smoke | Phase 3 must reference the `realtime-server` current spec and reuse Phase 2 connection lifecycle, Socket.IO client identity, shared event names, setup snapshot fields, socket-count status semantics, and two-client integration test approach before adding rooms, input synchronization, or a server-authoritative game loop |
| 3 | `add-room-server-game-loop` | completed | Rooms, server authoritative game loop, and realtime state broadcast | Phase 2 completed with local Express/Socket.IO server behavior and the `realtime-server` current spec | Two browser clients can join the same room, send inputs, receive server-controlled `gameState`, and complete a 1v1 match | Implemented: in-memory two-player rooms, p1/p2 slot assignment, shared room event contracts, server-owned `GameState` tick loop, serialized `PlayerInput` synchronization, room state broadcasts, ready/map-vote transitions, match-ended payload, server-owned disconnect cleanup, browser page lifecycle socket disconnect cleanup, browser room client integration with slot-independent WASD/Space room controls, and two-client Socket.IO integration verification | Phase 4 replaces the test-style direct room entry with player names, lobby chat, explicit Create Room, room list, and room staging; realtime socket count remains diagnostic status and not lobby player count, room participant count, or match-record source data |
| 4 | `add-lobby-room-staging` / `complete-lobby-room-staging-flow` / `separate-lobby-screen-ux` / `add-lobby-server-player-panel` | completed | Player profile, lobby chat, explicit room creation, room list, room preparation lifecycle, lobby-first UX, and server player presence clarity | Phase 3 delivered 1v1 room loop behavior plus corrected socket-count and disconnect semantics | Players can set display names, chat in a full-page lobby, create 4/5/6-player staging rooms, join from a compact room list, see server player presence grouped by lobby versus room/staging state, ready in a full-page preparation screen, exit rooms, and receive kick or room-closed notifications without the playfield interfering | Implemented: functional lobby/staging, independent lobby and staging screens, expanded lobby chat, debug-only diagnostics, Server Players panel, status-colored player names, compact Open Rooms rows, and served-browser desktop/narrow verification | Phase 5 consumes verified ready-to-start staging rooms with capacity 4, 5, or 6 from the refined lobby and independent staging screen; Phase 5 owns 4-6 player gameplay, late-join spectators, and hit-player spectating |
| 5 | `add-variable-player-rooms-spectators` | completed | Variable player slots, 4-6 player game state, and spectator flow | Phase 4 delivered verified lobby profile, room capacity, participants, ready-to-start staging handoff, independent lobby screen, independent staging screen, expanded lobby chat, debug-only diagnostics, Server Players panel, status-colored player names, and compact Open Rooms rows in the served game UI | A full 4/5/6-player ready room can start gameplay; late joiners enter spectator mode after gameplay starts; hit players can spectate until the round ends | Implemented: capacity-derived p1-p6 gameplay rosters, p1-p6 map spawns, multi-player hit elimination and round spectating, all-player map voters, ranked `server:match-ended` participant results, late spectator role with `playerId: null`, spectator-safe room client commands, multiplayer roster/spectator UI, and responsive served-browser verification | Phase 6 match records use `ServerMatchEndedPayload.winnerPlayerId`, `participants`, `finalScores`, timestamps, rounds-per-map, ending map id, and map-cycle fields from the Phase 5 multi-player result shape |
| 6 | `add-match-records` | planned | Multi-player match result persistence and recent match reads | Phase 5 delivered multi-player match completion behavior and ranked `server:match-ended` payloads | Completed multi-player matches are persisted once per match and recent match results are readable from the frontend | Planned: `match-records` spec and persistence implementation | Local MVP has enough behavior and records to prepare deployment validation |
| 7 | `deploy-zeabur` | planned | Deployment, environment configuration, and online stability checks | Phase 6 delivered local MVP with records | Zeabur deployment serves the app and supports online lobby, staging, and multi-player match validation with basic disconnect and room cleanup behavior | Planned: `deployment` spec and deployment configuration | MVP is online and ready for post-MVP enhancements |

## Required Current Specs By Phase

This roadmap is the mandatory starting point for future TankWar proposals. When a proposal references a roadmap phase, the agent MUST read this roadmap first and MUST expand to the current specs listed for that phase before drafting or applying the change. Archived changes remain historical context only.

| Phase | Proposal Group | Required Current Specs |
| ----- | -------------- | ---------------------- |
| 0 | `define-tankwar-learning-roadmap` | `openspec/specs/tank-game-roadmap/spec.md` |
| 1 | `build-local-react-game` | `openspec/specs/tank-game-roadmap/spec.md` |
| 1.5 | `add-local-match-setup-map-voting` / `refine-map-cycle-fullscreen-gameplay` | `openspec/specs/tank-game-roadmap/spec.md` |
| 1.6 | `add-pre-match-map-selection` | `openspec/specs/tank-game-roadmap/spec.md` |
| 2 | `add-node-socket-server` | `openspec/specs/tank-game-roadmap/spec.md` |
| 3 | `add-room-server-game-loop` | `openspec/specs/tank-game-roadmap/spec.md`, `openspec/specs/realtime-server/spec.md` |
| 4 | `add-lobby-room-staging` / `complete-lobby-room-staging-flow` / `separate-lobby-screen-ux` / `add-lobby-server-player-panel` | `openspec/specs/tank-game-roadmap/spec.md`, `openspec/specs/realtime-server/spec.md`, `openspec/specs/room-game-loop/spec.md`, `openspec/specs/lobby-room-staging/spec.md` |
| 5 | `add-variable-player-rooms-spectators` | `openspec/specs/tank-game-roadmap/spec.md`, `openspec/specs/realtime-server/spec.md`, `openspec/specs/room-game-loop/spec.md`, `openspec/specs/lobby-room-staging/spec.md`, `openspec/specs/variable-player-rooms-spectators/spec.md` |
| 6 | `add-match-records` | `openspec/specs/tank-game-roadmap/spec.md`, `openspec/specs/realtime-server/spec.md`, `openspec/specs/room-game-loop/spec.md`, `openspec/specs/lobby-room-staging/spec.md`, `openspec/specs/variable-player-rooms-spectators/spec.md` |
| 7 | `deploy-zeabur` | `openspec/specs/tank-game-roadmap/spec.md`, `openspec/specs/realtime-server/spec.md`, `openspec/specs/room-game-loop/spec.md`, `openspec/specs/lobby-room-staging/spec.md`, `openspec/specs/variable-player-rooms-spectators/spec.md`, future `openspec/specs/match-records/spec.md` after Phase 6 archives |

When a future proposal archives and creates or modifies a current spec that later phases must depend on, the archive/apply work MUST update this table and the matching roadmap handoff so later agents can discover the required context by reading only this roadmap as the entry point.

## Timeline

| Date | Change | Result | Current Source Of Truth |
| ---- | ------ | ------ | ----------------------- |
| 2026-06-08 | `define-tankwar-learning-roadmap` archived | Created the staged roadmap and artifact responsibility rules. No runtime behavior existed yet. | `tank-game-roadmap` |
| 2026-06-08 | `build-local-react-game` archived | Created the first local React/Vite Canvas game and the initial local frontend behavior spec. This version included the original local match-over / winner behavior. | Historical baseline in archive; superseded where Phase 1.5 refined it |
| 2026-06-08 | `add-local-match-setup-map-voting` archived | Implemented local match setup, a map catalog, and map voting. Its original delta used `totalRounds`, per-round voting, and `match-over`; those details were later superseded. This change was archived with spec sync skipped so the old delta would not overwrite the refined current behavior. | Historical context only |
| 2026-06-08 | `refine-map-cycle-fullscreen-gameplay` archived | Replaced the misleading Phase 1.5 semantics with `roundsPerMap`, endless map cycles, map voting only after each completed map cycle, no local match-over/final winner, and fullscreen gameplay-first UI. | This `tank-game-roadmap` spec |
| 2026-06-08 | Manual spec consolidation | Moved the former current `frontend-game` details into this roadmap and removed `openspec/specs/frontend-game/spec.md` as a current spec. | This `tank-game-roadmap` spec |
| 2026-06-08 | Phase 1.6 planning discussion | Confirmed that two local maps already exist in code, but the user-visible pre-match flow does not yet expose a starting-map choice. Phase 1.6 is planned to make both maps visible and selectable before gameplay starts. | This `tank-game-roadmap` spec |
| 2026-06-08 | `add-pre-match-map-selection` applied | Added pre-match starting-map selection from the existing local map catalog. Users can see `training-yard` and `crossfire` before Start, choose the first map cycle's map, start on Crossfire, and reset setup defaults with New Session. | This `tank-game-roadmap` spec |
| 2026-06-08 | `add-node-socket-server` archived | Added the local Express/Socket.IO Phase 2 foundation: server command, built-app serving, shared realtime event contracts, browser realtime status, setup snapshot hello/welcome flow, client count broadcast, test message exchange, automated two-client integration tests, and browser smoke verification. | This `tank-game-roadmap` spec for phase handoff; `realtime-server` current spec for server and Socket.IO behavior |
| 2026-06-09 | `add-room-server-game-loop` applied | Added the Phase 3 realtime room gameplay foundation: shared room events, in-memory two-player rooms, p1/p2 assignment, server-authoritative `GameState` ticks, serialized input synchronization, ready/map-vote transitions, match-ended result payload, disconnect cleanup, browser room client UI, and automated room verification. | This `tank-game-roadmap` spec for phase handoff; `room-game-loop` current spec after archive for room and server game loop behavior |
| 2026-06-09 | `standardize-room-client-controls` applied | Manual two-page room testing found that the `p2` room client inherited the local-only Arrow key profile. Room clients were corrected so every browser uses WASD and Space for its assigned server slot while same-window local-only play keeps split p1/p2 keyboard controls. | This `tank-game-roadmap` spec for phase handoff; `room-game-loop` current spec for corrected browser room controls |
| 2026-06-09 | `clarify-socket-count-and-disconnect-cleanup` applied | Close-and-reopen browser testing found that the realtime HUD label `Clients` was misleading because `server:client-count` reports Socket.IO sockets, not human players or browser windows. The HUD now uses socket-count wording, page exit events actively disconnect realtime and room sockets where delivered, and room disconnect cleanup is verified as server-owned slot and empty-room cleanup. | This `tank-game-roadmap` spec for phase handoff; `realtime-server` current spec for socket-count semantics; `room-game-loop` current spec for room disconnect cleanup |
| 2026-06-09 | `add-lobby-room-staging` applied | Reordered post-Phase-3 roadmap work so lobby profile, lobby chat, explicit Create Room, room list, and room staging precede 4-6 player gameplay, match records, and deployment. | This `tank-game-roadmap` spec for phase handoff; future `lobby-room-staging` current spec after archive |
| 2026-06-09 | `complete-lobby-room-staging-flow` applied | Corrective Phase 4 work began after user review found that the actual served game still did not satisfy the lobby-first workflow described by Phase 4. Phase 5 remains planned until the visible served-app lobby, room list, staging page, ready gate, exit, kick, and notifications are verified. | This `tank-game-roadmap` spec for corrective phase status; `lobby-room-staging` current spec for Phase 4 behavior |
| 2026-06-09 | `separate-lobby-screen-ux` applied | User review found that the functional lobby still appeared as a cramped playfield overlay and chat only displayed three rows. Phase 4 UX corrective work now requires independent lobby and staging screens, expanded lobby chat, local practice as a secondary entry, and debug-only diagnostics before Phase 5 starts. | This `tank-game-roadmap` spec for corrective phase status; `lobby-room-staging` current spec for Phase 4 player-facing UX |
| 2026-06-09 | `add-lobby-server-player-panel` applied | User review found that the independent lobby still needed a clearer server presence area, a slightly narrower rooms section, state-colored player names, and compact Open Rooms rows. Phase 4 UX refinement now requires a Server Players panel between Lobby rooms and Lobby Chat before Phase 5 starts. | This `tank-game-roadmap` spec for corrective phase status; `lobby-room-staging` current spec for Phase 4 player-facing UX |
| 2026-06-10 | `add-lobby-server-player-panel` completed | Completed the final Phase 4 UX refinement: Server Players panel, lobby versus in-room/staging player counts, status-colored player names, compact Open Rooms rows, and responsive desktop/narrow browser verification. Phase 4 is now completed and Phase 5 may begin from the verified lobby/staging handoff. | This `tank-game-roadmap` spec for Phase 4 completion; `lobby-room-staging` current spec for Phase 4 player-facing UX |
| 2026-06-10 | `add-variable-player-rooms-spectators` applied | Completed Phase 5 multiplayer gameplay: 4/5/6-player staging rooms start server-authoritative gameplay with stable p1-pN assignment, hit players spectate until round reset, late joiners enter spectator mode, room payloads expose player and spectator snapshots, and match-ended payloads use ranked multiplayer participant results. | This `tank-game-roadmap` spec for Phase 5 completion; `variable-player-rooms-spectators` current spec for multiplayer gameplay and spectator behavior |

## Current Phase 1.5 Summary

Phase 1.5 is completed as the refined map-cycle version, not the earlier fixed-total-round version. The current behavior is:

- Players choose `roundsPerMap` from 3, 5, or 7 before play starts.
- A map cycle plays the selected number of rounds on the same map.
- After a non-final round within the map cycle, the next action starts the next round on the same map.
- After the final round within the map cycle, the next action enters `map-vote`.
- Map voting supports generic voter ids and eligible map ids, with an injected random tie-breaker for tied highest votes.
- Scores continue across map cycles.
- The local Phase 1.5 flow does not expose `match-over`, final winner state, or superseded `totalRounds`.
- The detailed current local frontend behavior and contracts are recorded below in this same roadmap spec.

## Current Phase 1.6 Summary

Phase 1.6 closes the usability gap between the existing map catalog and what users can choose before play starts. The current implementation has two local maps, post-map-cycle voting, and pre-match starting-map selection before the first map cycle begins.

Phase 1.6 current behavior:

- Pre-match setup shows both available local maps, currently `training-yard` and `crossfire`.
- The user chooses the starting map before pressing Start.
- The first map cycle starts at round 1 on the selected map.
- Existing post-map-cycle map voting remains unchanged.
- `MapDefinition` remains the local serializable map contract; no database, remote map loading, or map editor is introduced in Phase 1.6.
- Phase 2 Socket.IO setup should carry the selected starting map alongside `roundsPerMap`.

## Current Phase 2 Summary

Phase 2 establishes the local realtime foundation for later multiplayer work without moving gameplay authority to the server yet. The current Phase 2 behavior is:

- `npm run serve:realtime` starts a local Node.js Express server for the built app and Socket.IO endpoint on the same origin.
- Shared event contracts define `client:hello`, `server:welcome`, `server:client-count`, `client:test-message`, and `server:test-message`.
- `ClientSetupSnapshot` carries `roundsPerMap`, selected starting map id, and available map ids from the Phase 1.6 local setup.
- Browser clients show realtime connected, disconnected, or unavailable status without blocking local Vite-only gameplay.
- The server assigns Socket.IO client identity, acknowledges setup snapshots, broadcasts connected Socket.IO socket counts with socket ids, and supports Phase 2 test message exchange.
- The realtime status count is diagnostic socket-count data; it is not a human user count, browser-window count, room player count, or active room count.
- Phase 2 deliberately does not add rooms, input synchronization, gameplay state broadcast, persistence, auth, deployment configuration, or a server-authoritative loop.
- Phase 3 room and server game loop work must use the `realtime-server` current spec.

## Current Phase 3 Summary

Phase 3 moves 1v1 realtime gameplay authority from browser-local simulation to the server for room matches while preserving local-only gameplay when no room is joined. The current Phase 3 behavior is:

- Shared realtime contracts define `client:join-room`, `server:room-joined`, `server:room-state`, `client:player-input`, `client:room-ready`, `client:map-vote`, `server:match-ended`, and `server:room-error`.
- The server keeps in-memory two-player rooms, assigns `p1` and `p2` slots, rejects a third player from a full room, and normalizes unsupported room setup values to supported local map-cycle values.
- The server owns the room `GameState`, applies each assigned player's latest serialized `PlayerInput` on authoritative ticks, and broadcasts server room state snapshots.
- Non-final round-over state waits for both assigned players to send ready before starting the next same-map round.
- A tied completed map cycle enters map voting; valid votes from both assigned players start the next map cycle with scores preserved.
- A completed map cycle with a cumulative score leader ends the room match and emits one `server:match-ended` payload.
- The match-ended payload contains winner, loser, room id, match start time, match end time, duration, final scores, rounds per map, ending map id, and map cycle as the Phase 3 1v1 result shape; Phase 6 persistence must wait for the Phase 5 multi-player result shape before finalizing records.
- Browser page lifecycle cleanup disconnects realtime and room sockets on `pagehide` and `beforeunload` where those page exit events are delivered.
- Disconnecting an assigned room socket stops active room simulation, broadcasts abandoned state to remaining clients, releases the assigned slot, and cleans up empty rooms on the server.
- Browser room mode can join a room, show room id and assigned slot, send WASD and Space room-client input for the assigned slot regardless of `p1` or `p2` assignment, send room commands, render server-controlled `GameState`, and show match-ended results.
- Existing local-only pre-match setup and keyboard gameplay remain usable when no room is joined or realtime room play is unavailable.

## Current Phase 4 Summary

Phase 4 is the completed lobby room staging phase. It formalizes the multiplayer entry flow before changing the p1/p2 game core into a 4-6 player model, and it is complete because the served game UI now exposes the lobby-first workflow as independent player screens with expanded chat, server player presence, and responsive lobby layout verification.

Phase 4 target behavior:

- Browser clients can set a realtime display name without account login or durable identity storage.
- Lobby clients can send and receive explicit lobby chat messages; Phase 2 test messages remain diagnostic transport checks only.
- Lobby state lists players and rooms from lobby/staging records, not from diagnostic Socket.IO socket counts.
- Create Room is explicit and supports capacities 4, 5, and 6, with 4 as the default UI choice.
- Room hosters auto-join their created staging room and can kick non-ready participants.
- Room staging waits for the configured capacity to be full and all participants to be ready before reaching ready-to-start.
- Non-hoster exit keeps the room open; hoster exit or hoster disconnect closes the room and returns participants to lobby.
- The served app opens on a full-page lobby screen, not the local gameplay canvas.
- Room staging is a full-page preparation screen with visible capacity slots and participant readiness.
- Lobby chat uses a dedicated scrollable panel that renders the server-provided recent message history beyond three messages.
- The lobby includes a Server Players panel between the rooms area and Lobby Chat on desktop layouts.
- Server player counts and names are derived from lobby player records; players with `inRoomId === null` are shown as Lobby players and players with `inRoomId !== null` are shown as in-room/staging players.
- Lobby player names use the default white treatment; in-room/staging player names use a non-white accent treatment. This Phase 4 accent state does not mean active 4-6 player gameplay.
- Open Rooms rows are compact and do not stretch vertically to fill unused lobby panel height.
- Diagnostics, test message controls, and direct 1v1 room joining are hidden from normal player flow and visible only through debug mode.
- Local-only practice remains available as a secondary entry from the lobby-first shell.
- Phase 4 ready-to-start does not start 4-6 player gameplay or create a 4-6 player `GameState`; Phase 5 owns that game model work.

Completed status:

- `add-lobby-room-staging` created a partial lobby/staging foundation and current specs.
- `complete-lobby-room-staging-flow` completed the functional served-app lobby-first flow, ready gate, exit, kick, and notifications.
- `separate-lobby-screen-ux` completed the independent lobby and staging screens, expanded chat, and debug-only diagnostics behavior.
- `add-lobby-server-player-panel` completed the remaining Phase 4 UX refinement work with a Server Players panel, status-colored player names, compact Open Rooms rows, and desktop/narrow served-browser verification.
- Phase 5 consumed the verified Phase 4 lobby/staging handoff and now owns the active multiplayer gameplay and spectator contract.

## Current Phase 5 Summary

Phase 5 is the completed variable-player multiplayer and spectator phase. It turns the Phase 4 ready-to-start staging handoff into server-authoritative 4/5/6-player gameplay while preserving Local Practice as the browser-local p1/p2 flow.

Phase 5 current behavior:

- `PlayerId` supports p1 through p6, with local-only helpers preserving p1/p2 Local Practice defaults.
- Lobby rooms with capacity 4, 5, or 6 start gameplay only after the room is full and all participants are ready.
- Gameplay rosters are derived from staging participant join order and assign p1 through pN for the selected room capacity.
- Every local map defines p1 through p6 spawn points, and multiplayer `GameState` contains only the active room player ids.
- Projectile hits eliminate only the target tank for the current round, award one point to the shooter, and continue the round while at least two tanks remain active.
- Eliminated players remain round spectators until the next same-map round or next map cycle restores all original player slots.
- Late joiners to playing rooms become spectators with `role: "spectator"` and `playerId: null`; spectators receive room state and match-ended events but do not submit input, ready, or map-vote commands.
- Room state payloads expose player snapshots with player id, client id, display name, connected state, and active/spectating round status, plus a separate spectator snapshot list.
- Completed multiplayer matches emit a ranked `server:match-ended` payload with `winnerPlayerId`, `winnerClientId`, `participants`, `finalScores`, timestamps, duration, rounds per map, ending map id, and map cycle.
- Phase 6 match records must persist the Phase 5 ranked multiplayer result shape rather than the earlier Phase 3 winner/loser pair.

## Requirements

### Requirement: Roadmap Owns Phase Sequencing

The TankWar roadmap SHALL define the ordered proposal groups used to develop the project as a staged learning program.

#### Scenario: Agent identifies the next phase

- **WHEN** an agent reads the TankWar roadmap before creating a new phase proposal
- **THEN** the agent can identify the ordered proposal groups, each group's learning focus, and each group's completion standard

##### Example: proposal group order

| Order | Proposal Group | Learning Focus |
| ----- | -------------- | -------------- |
| 0 | `define-tankwar-learning-roadmap` | Spectra roadmap governance and handoff rules |
| 1 | `build-local-react-game` | React, TypeScript, Canvas, and local game state architecture |
| 1.5 | `add-local-match-setup-map-voting` / `refine-map-cycle-fullscreen-gameplay` | Frontend state machine, match setup, map catalog, local map voting, and fullscreen gameplay UI |
| 1.6 | `add-pre-match-map-selection` | Pre-match setup UX, map catalog visibility, and selected starting map flow |
| 2 | `add-node-socket-server` | Node.js, Express, Socket.IO connection, and event contract basics |
| 3 | `add-room-server-game-loop` | Rooms, server authoritative game loop, and realtime state broadcast |
| 4 | `add-lobby-room-staging` | Player profile, lobby chat, explicit room creation, room list, and room preparation lifecycle |
| 5 | `add-variable-player-rooms-spectators` | 4-6 player gameplay model, variable player slots, late-join spectators, and hit-player spectating |
| 6 | `add-match-records` | Multi-player match result persistence and recent match reads |
| 7 | `deploy-zeabur` | Deployment, environment configuration, and online stability checks |

---
### Requirement: Roadmap Records Phase Handoff

The TankWar roadmap SHALL record phase status, delivered outcomes, dependencies, and handoff notes for every proposal group. When a completed phase receives a corrective refinement before the next phase begins, the roadmap MUST record the final refined behavior, not the superseded intermediate behavior.

#### Scenario: Completed phase prepares the next phase

- **WHEN** a proposal group is completed and archived
- **THEN** the roadmap records the completed status, delivered outcomes, and handoff notes required by the next proposal group

##### Example: handoff fields

| Field | Required Content |
| ----- | ---------------- |
| Status | planned, active, or completed |
| Depends On | Prior proposal groups or current specs required before starting |
| Delivered | Observable capabilities or artifacts produced by the phase |
| Handoff To Next Phase | Specific facts the next proposal group relies on |

#### Scenario: Phase 1.5 refinement updates Socket.IO handoff

- **WHEN** `refine-map-cycle-fullscreen-gameplay` is completed and current behavior is consolidated into this roadmap
- **THEN** the Phase 1.5 roadmap row records fullscreen gameplay-first layout, `roundsPerMap` setup, endless map-cycle lifecycle, and map voting after each completed map cycle
- **THEN** the Phase 2 roadmap row depends on the refined contracts in this spec rather than superseded `totalRounds` or per-round-vote behavior

##### Example: Phase 1.5 final handoff fields

| Field | Required Content |
| ----- | ---------------- |
| Status | completed after `add-local-match-setup-map-voting` and `refine-map-cycle-fullscreen-gameplay` are both applied and archived |
| Delivered | Local fullscreen gameplay shell, overlay setup and voting UI, two local maps, serializable `MatchConfig.roundsPerMap`, `MapDefinition`, `MapVoteState`, and `GameState.mapCycle` contract |
| Handoff To Next Phase | Phase 2 Socket.IO transport uses `roundsPerMap`, `currentMapId`, `mapCycle`, round within map cycle, score values, available map ids, and generic voter-shaped map votes |

#### Scenario: Phase 1.6 completion updates selected-map handoff

- **WHEN** `add-pre-match-map-selection` is completed and archived
- **THEN** the Phase 1.6 roadmap row records completed status, pre-match map catalog display, starting-map selection control, and selected-map startup behavior
- **THEN** the Phase 2 roadmap row depends on selected starting map state in addition to rounds-per-map setup and map-cycle voting

##### Example: Phase 1.6 final handoff fields

| Field | Required Content |
| ----- | ---------------- |
| Status | completed after `add-pre-match-map-selection` is applied and archived |
| Delivered | Pre-match map catalog display, starting-map selection control, selected-map startup behavior, and verification that `training-yard` and `crossfire` are both visible before Start |
| Handoff To Next Phase | Phase 2 Socket.IO setup transports `roundsPerMap` and selected starting `mapId` before gameplay begins |

#### Scenario: Phase 2 completion updates room-game-loop handoff

- **WHEN** `add-node-socket-server` is completed and archived
- **THEN** the Phase 2 roadmap row records completed status, local Express server delivery, Socket.IO connection lifecycle, shared realtime event contracts, and two-client test message verification
- **THEN** the Phase 3 roadmap row depends on the `realtime-server` current spec in addition to local frontend setup and map-cycle contracts

##### Example: Phase 2 final handoff fields

| Field | Required Content |
| ----- | ---------------- |
| Status | completed after `add-node-socket-server` is applied and archived |
| Delivered | Local Node.js Express server serving the built app, Socket.IO endpoint, shared event contract module, browser realtime status, client hello setup snapshot, server welcome, connected client count, and test message exchange |
| Handoff To Next Phase | Phase 3 room and server game loop work uses the Phase 2 connection lifecycle, Socket.IO client identity, event naming pattern, setup snapshot fields, and two-client integration test approach |

#### Scenario: Phase 3 completion updates lobby handoff

- **WHEN** `add-room-server-game-loop` is completed and archived
- **THEN** the Phase 3 roadmap row records completed status, room membership, server-authoritative game loop, client input synchronization, server `GameState` broadcast, match completion, and two-client verification
- **THEN** the Phase 4 roadmap row depends on the realtime session, room identity, p1/p2 room boundaries, and diagnostic socket-count semantics delivered by the room game loop phase

##### Example: Phase 3 final handoff fields

| Field | Required Content |
| ----- | ---------------- |
| Status | completed after `add-room-server-game-loop` is applied and archived |
| Delivered | In-memory two-player rooms, p1/p2 slot assignment, serialized `PlayerInput` events, server-owned `GameState` tick loop, `server:room-state` broadcasts, ready/map-vote transitions, and `server:match-ended` result emission |
| Handoff To Next Phase | Phase 4 lobby staging reuses the same realtime session and room event contracts while replacing direct test-style room entry with player names, lobby chat, explicit Create Room, room list, and room staging; Phase 4 does not convert the p1/p2 `GameState` into 4-6 player gameplay |

#### Scenario: Phase 3 control correction updates room handoff

- **WHEN** `standardize-room-client-controls` is completed and archived after `add-room-server-game-loop`
- **THEN** the roadmap timeline records the change as a post-Phase-3 correction discovered during two-page manual room testing
- **THEN** the current Phase 3 summary records that every browser room client sends WASD and Space input for its assigned slot regardless of `p1` or `p2` assignment
- **THEN** local keyboard control requirements distinguish same-window local-only player controls from room-client controls
- **THEN** Phase 4 proposal context continues to use `tank-game-roadmap`, `realtime-server`, and `room-game-loop` as required current specs

#### Scenario: Phase 3 socket-count correction updates disconnect handoff

- **WHEN** `clarify-socket-count-and-disconnect-cleanup` is completed and archived after `add-room-server-game-loop`
- **THEN** the roadmap timeline records the change as a post-Phase-3 correction discovered during close-and-reopen browser testing
- **THEN** the current Phase 2 summary records that the realtime status count is a Socket.IO socket count rather than a human user, browser-window, room player, or active room count
- **THEN** the current Phase 3 summary records that browser page lifecycle cleanup disconnects realtime and room sockets where page exit events are delivered
- **THEN** the current Phase 3 summary records that room slot release and empty room cleanup remain server-owned disconnect responsibilities
- **THEN** Phase 4 proposal context treats socket count as diagnostic realtime status and derives lobby player count, room participant count, and room list state from lobby/staging records instead

---
### Requirement: Roadmap Defines Required Current Specs By Phase

The TankWar roadmap SHALL define the current spec files each phase proposal MUST read before drafting, applying, or archiving that phase. This phase context table MUST be maintained whenever an archived proposal creates or modifies a current spec that later phases rely on.

#### Scenario: Agent expands phase context from roadmap

- **WHEN** an agent starts a proposal for a roadmap phase after reading this roadmap
- **THEN** the agent reads every file listed for that phase in the Required Current Specs By Phase table
- **THEN** the proposal cites those current specs as primary context
- **THEN** archived changes are used only as historical context

##### Example: required current specs by phase

| Phase | Required current specs |
| ----- | ---------------------- |
| 4 | `openspec/specs/tank-game-roadmap/spec.md`, `openspec/specs/realtime-server/spec.md`, `openspec/specs/room-game-loop/spec.md`, `openspec/specs/lobby-room-staging/spec.md` |
| 5 | `openspec/specs/tank-game-roadmap/spec.md`, `openspec/specs/realtime-server/spec.md`, `openspec/specs/room-game-loop/spec.md`, `openspec/specs/lobby-room-staging/spec.md` |
| 6 | `openspec/specs/tank-game-roadmap/spec.md`, `openspec/specs/realtime-server/spec.md`, `openspec/specs/room-game-loop/spec.md`, `openspec/specs/lobby-room-staging/spec.md`, future multiplayer gameplay spec after Phase 5 archives |
| 7 | `openspec/specs/tank-game-roadmap/spec.md`, `openspec/specs/realtime-server/spec.md`, `openspec/specs/room-game-loop/spec.md`, `openspec/specs/lobby-room-staging/spec.md`, future multiplayer gameplay spec after Phase 5 archives, future `openspec/specs/match-records/spec.md` after Phase 6 archives |

#### Scenario: Archive-created current spec updates later phase context

- **WHEN** a proposal is archived and creates or modifies a current spec needed by a later phase
- **THEN** the archive/apply work updates the Required Current Specs By Phase table
- **THEN** every later affected phase row lists the new or modified current spec
- **THEN** the matching roadmap handoff names the behavior that later phase must inherit from that spec

##### Example: Phase 5 inherits lobby staging context

- **GIVEN** `add-lobby-room-staging` archived and created `openspec/specs/lobby-room-staging/spec.md`
- **WHEN** Phase 5 `add-variable-player-rooms-spectators` is proposed
- **THEN** the Phase 5 required context includes `lobby-room-staging`
- **THEN** the proposal uses room capacity, participants, ready-to-start state, and staging lifecycle as its multiplayer gameplay input

#### Scenario: Future domain spec extends deployment context

- **WHEN** Phase 6 `add-match-records` archives and creates `openspec/specs/match-records/spec.md`
- **THEN** the Phase 7 required context row is updated to include `match-records`
- **THEN** Phase 7 deployment planning reads match record behavior from the current spec rather than archived Phase 6 artifacts

---
### Requirement: Proposals Reference Current Specs

Each TankWar phase proposal SHALL reference this roadmap phase and the current behavior requirements in this same spec as its primary context. Archived proposals MUST NOT be used as the primary source of current system behavior. When a refinement changes a prior phase before the next phase begins, later proposals MUST reference the refined current requirements and roadmap handoff.

#### Scenario: Proposal starts after a prior phase is archived

- **WHEN** an agent creates a proposal after a previous proposal group has been archived
- **THEN** the new proposal cites the TankWar roadmap phase and current requirements in this spec that describe completed behavior
- **THEN** archived changes are treated only as historical context

##### Example: phase 2 context source

- **GIVEN** `add-local-match-setup-map-voting`, `refine-map-cycle-fullscreen-gameplay`, and `add-pre-match-map-selection` have been archived and this roadmap contains the consolidated local frontend requirements
- **WHEN** an agent creates `add-node-socket-server`
- **THEN** the proposal references `tank-game-roadmap` phase 2 and the local frontend requirements in this spec
- **THEN** the archived `build-local-react-game`, `add-local-match-setup-map-voting`, `refine-map-cycle-fullscreen-gameplay`, and `add-pre-match-map-selection` changes are used only for historical rationale
- **THEN** the Phase 2 proposal treats `roundsPerMap`, selected starting map, local map catalog, and endless map-cycle voting as the current frontend contract

#### Scenario: Phase 3 proposal starts after realtime server completion

- **WHEN** an agent creates `add-room-server-game-loop` after `add-node-socket-server` is archived
- **THEN** the proposal references `tank-game-roadmap` phase 3 and the `realtime-server` current spec
- **THEN** the proposal treats Phase 2 connection lifecycle, Socket.IO client identity, shared event names, and setup snapshot payloads as current realtime contracts
- **THEN** archived Phase 2 change artifacts are used only for historical rationale

---
### Requirement: Roadmap Separates Artifact Responsibilities

The TankWar roadmap SHALL define the responsibilities of PRD, roadmap spec, active changes, archived changes, and any future domain specs.

#### Scenario: Agent chooses where to capture information

- **WHEN** an agent needs to record product intent, phase sequencing, current frontend behavior, active work, or historical decisions
- **THEN** the roadmap provides a distinct destination for each information type

##### Example: artifact responsibility map

| Information Type | Destination |
| ---------------- | ----------- |
| Product intent and MVP direction | PRD source material |
| Phase sequencing, timeline, handoff summary, and current local frontend behavior | `openspec/specs/tank-game-roadmap/spec.md` |
| Future server, room, records, and deployment behavior | Matching domain specs under `openspec/specs/` when those phases create them |
| Work currently being proposed or implemented | `openspec/changes/` active change artifacts |
| Historical decisions from completed work | `openspec/changes/archive/` archived changes |

---
### Requirement: Frontend Details Are Consolidated Into Roadmap

The TankWar roadmap SHALL contain the current local frontend behavior and contracts that were formerly represented by a separate `frontend-game` current spec.

#### Scenario: Agent needs frontend behavior details

- **WHEN** an agent needs the exact local frontend contracts, UI states, map-cycle behavior, or verification expectations
- **THEN** the agent reads the local frontend requirements in this roadmap spec
- **THEN** the agent does not require `openspec/specs/frontend-game/spec.md`

#### Scenario: Agent sees superseded archive behavior

- **WHEN** an archived change describes `totalRounds`, per-round map voting, `match-over`, or final winner identity for Phase 1.5
- **THEN** the agent treats that archive content as historical context only
- **THEN** the agent follows the consolidated current requirements in this roadmap instead

##### Example: source selection for Phase 2 proposal

| Question | Primary Source |
| -------- | -------------- |
| Which proposal group comes next? | This roadmap |
| What did Phase 1.5 finally deliver? | This roadmap timeline and roadmap row |
| What fields should Socket.IO transport later reuse? | This roadmap's local frontend contract requirements |
| What did the older `add-local-match-setup-map-voting` proposal originally say? | Archived change, historical context only |

---
### Requirement: Roadmap Inserts Lobby Staging Before Multiplayer Gameplay

The roadmap SHALL place lobby room staging before 4-6 player gameplay, match records, and deployment. Phase 4 SHALL create the lobby and room preparation foundation without changing the game core to support 4-6 active tanks.

#### Scenario: Phase 4 prepares Phase 5

- **WHEN** `add-lobby-room-staging` is completed and archived
- **THEN** the roadmap records display name, lobby chat, Create Room, room list, room staging, ready gate, kick, exit, and room close as delivered Phase 4 behavior
- **THEN** the Phase 5 roadmap row depends on ready-to-start staging rooms with capacity 4, 5, or 6
- **THEN** Phase 5 owns 4-6 player gameplay and spectator behavior

#### Scenario: Match records move after multiplayer gameplay

- **WHEN** the roadmap includes `add-variable-player-rooms-spectators` before match persistence
- **THEN** `add-match-records` depends on the multi-player match result shape delivered by Phase 5
- **THEN** match record persistence does not lock in the earlier Phase 3 1v1-only winner and loser payload as the final record shape

---
### Requirement: Domain Specs Are Added Incrementally

The TankWar roadmap SHALL require domain specs to be created or modified only when a phase proposal defines current behavior for that domain. The local frontend domain is an exception by project decision: its current behavior is consolidated into this roadmap instead of remaining in a separate `frontend-game` spec file.

#### Scenario: Roadmap proposal completes before game implementation

- **WHEN** the roadmap proposal is completed
- **THEN** the only required new capability spec is `tank-game-roadmap`
- **THEN** `realtime-server`, `room-game-loop`, `lobby-room-staging`, multiplayer gameplay, `match-records`, and `deployment` specs remain future outputs of their corresponding proposal groups

##### Example: phase 0 spec output

- **GIVEN** no game runtime has been implemented
- **WHEN** `define-tankwar-learning-roadmap` is applied
- **THEN** `openspec/specs/tank-game-roadmap/spec.md` exists

#### Scenario: Runtime phase defines behavior

- **WHEN** a later phase proposal introduces server, room, persistence, or deployment behavior
- **THEN** that proposal creates or modifies the matching domain spec for the behavior it introduces

##### Example: phase-owned domain spec

| Proposal Group | Current Spec Created Or Modified |
| -------------- | -------------------------------- |
| `build-local-react-game` | `tank-game-roadmap` after consolidation |
| `add-local-match-setup-map-voting` | `tank-game-roadmap` after consolidation |
| `refine-map-cycle-fullscreen-gameplay` | `tank-game-roadmap` after consolidation |
| `add-pre-match-map-selection` | `tank-game-roadmap` after consolidation |
| `add-node-socket-server` | `realtime-server` |
| `add-room-server-game-loop` | `room-game-loop` |
| `add-lobby-room-staging` | `lobby-room-staging` |
| `add-variable-player-rooms-spectators` | future multiplayer gameplay spec, finalized in Phase 5 |
| `add-match-records` | `match-records` |
| `deploy-zeabur` | `deployment` |

#### Scenario: Realtime phase creates server domain spec

- **WHEN** `add-node-socket-server` is completed and archived
- **THEN** `openspec/specs/realtime-server/spec.md` exists as the current source of truth for Phase 2 server and Socket.IO behavior
- **THEN** later room and game-loop proposals reference `realtime-server` instead of re-deriving Phase 2 connection contracts from archived artifacts

---
### Requirement: Local Browser Game Shell

The local frontend SHALL provide a Vite React TypeScript browser application for the local TankWar game. The application SHALL run without requiring a backend service. During playing status, the application MUST use a fullscreen gameplay-first shell where the Canvas playfield occupies the primary viewport area and persistent HUD or action controls do not reserve fixed layout bands above or below the playfield. Pre-match setup, round-over actions, and map-vote controls MUST appear as overlays or modal surfaces within the same shell.

#### Scenario: Local game starts in browser

- **WHEN** a developer installs dependencies and starts the frontend development command
- **THEN** the browser displays the TankWar game shell with the Canvas playfield and local setup overlay
- **THEN** no HTTP API server or Socket.IO server is required for play

#### Scenario: Playing view prioritizes the Canvas

- **WHEN** the game status is playing on a desktop or narrow viewport
- **THEN** the Canvas playfield occupies the dominant visible area of the viewport
- **THEN** score, round, map, and status information are visible through overlay HUD elements
- **THEN** persistent setup, vote, or controls panels do not reduce the Canvas height through normal document flow

#### Scenario: Static production build completes

- **WHEN** the frontend build command runs
- **THEN** TypeScript checking and Vite bundling complete successfully
- **THEN** the generated frontend assets contain the React app and local game modules

---
### Requirement: Stable Local Game Contracts

The local frontend SHALL define serializable TypeScript contracts for local input, map-cycle setup, map definitions, map voting, and game state. `PlayerInput` MUST represent movement, turning, and fire intent with primitive values. `MatchConfig` MUST represent `roundsPerMap`. `MapDefinition` MUST represent a playable local map. `MapVoteState` MUST represent eligible maps, voter ids, submitted votes, and selected map identity. `GameState` MUST contain arena dimensions, two tank states, projectile states, obstacle states, score values, round number within the current map cycle, game status, current map identity, map-cycle identity, match config, and map vote state when voting is active. Phase 1.5 `GameState` MUST NOT require a final match winner for local gameplay.

#### Scenario: Player input is serializable

- **WHEN** keyboard state is sampled for a player
- **THEN** the resulting `PlayerInput` contains only primitive fields for moveForward, moveBackward, turnLeft, turnRight, and fire intent
- **THEN** the `PlayerInput` value can be copied or serialized without DOM, Canvas, React, or browser event references

#### Scenario: Map-cycle contracts are serializable

- **WHEN** `MatchConfig`, `MapDefinition`, `MapVoteState`, or `GameState` values are copied or serialized
- **THEN** each value contains only primitive values, arrays, and plain objects
- **THEN** each value can be transported later by Socket.IO without DOM, Canvas, React, browser event, or function references

#### Scenario: Renderer consumes complete game state

- **WHEN** the render module receives a `GameState` value during a playing round
- **THEN** the value contains all data needed to draw the arena, obstacles, both tanks, projectiles, scores, current round, current map identity, map-cycle identity, and game status
- **THEN** the render module does not need to read keyboard state, React component state, map catalog module state, or collision module state

##### Example: required contract data

| Contract | Required data |
| -------- | ------------- |
| `PlayerInput` | moveForward, moveBackward, turnLeft, turnRight, fire |
| `MatchConfig` | roundsPerMap |
| `MapDefinition` | mapId, name, difficulty, arena, spawns, obstacles |
| `MapVoteState` | eligibleMapIds, requiredVoterIds, votes, selectedMapId |
| `GameState` arena | width, height |
| `GameState` tank | playerId, position, rotation, alive state, reload timer |
| `GameState` projectile | projectileId, ownerId, position, velocity, active state |
| `GameState` obstacle | obstacleId, position, size |
| `GameState` map-cycle | scores, round number, mapCycle, status, currentMapId, matchConfig, roundWinnerId, mapVote |

---
### Requirement: Local Keyboard Controls

The local frontend SHALL support two local players on one keyboard when no realtime room has been joined. Player one controls SHALL map to W, S, A, D, and Space. Player two controls SHALL map to ArrowUp, ArrowDown, ArrowLeft, ArrowRight, and Enter. These same-window local-only keyboard profiles MUST NOT define the local keyboard profile required by browser room clients; room-client controls are governed by the `room-game-loop` capability.

#### Scenario: Player one input mapping

- **WHEN** W, S, A, D, or Space is pressed during input sampling for local-only gameplay
- **THEN** player one's `PlayerInput` reflects forward movement, backward movement, left turn, right turn, or fire intent for the matching key

#### Scenario: Player two input mapping

- **WHEN** ArrowUp, ArrowDown, ArrowLeft, ArrowRight, or Enter is pressed during input sampling for local-only gameplay
- **THEN** player two's `PlayerInput` reflects forward movement, backward movement, left turn, right turn, or fire intent for the matching key

#### Scenario: Released keys clear intent

- **WHEN** a mapped key is released before the next input sample during local-only gameplay
- **THEN** the matching `PlayerInput` field is false for the next update

#### Scenario: Room clients are outside local dual-keyboard mapping

- **WHEN** the browser has joined a realtime room
- **WHEN** the server assigns that browser to player slot `p2`
- **THEN** the local-only player two Arrow key and Enter profile is not required for controlling the assigned room tank
- **THEN** the room client control profile follows the `room-game-loop` current spec

---
### Requirement: Separated Local Game Modules

The local frontend SHALL separate state construction, input sampling, update logic, collision handling, and Canvas rendering into explicit modules. The update logic MUST accept previous `GameState`, per-player `PlayerInput` values, and elapsed time as inputs and MUST return the next `GameState` without reading from React components, DOM events, or Canvas drawing state.

#### Scenario: Frame processing uses separated modules

- **WHEN** the React shell processes an animation frame
- **THEN** input sampling produces one `PlayerInput` per player
- **THEN** update logic receives the previous `GameState`, both `PlayerInput` values, and elapsed time
- **THEN** rendering receives the returned `GameState` and draws it to Canvas

#### Scenario: Update logic is deterministic for equal inputs

- **WHEN** update logic receives the same previous `GameState`, the same `PlayerInput` values, and the same elapsed time twice
- **THEN** both calls return equivalent next `GameState` values
- **THEN** neither call depends on DOM event objects, Canvas context state, random numbers, wall-clock time, or React component internals

---
### Requirement: Tank Movement And Collision

The local frontend SHALL update tank rotation and movement from `PlayerInput` while preventing tanks from leaving the arena or overlapping blocking obstacles. Collision resolution MUST keep tank positions valid after every update.

#### Scenario: Tank rotates and moves from input

- **WHEN** a tank receives turnLeft or turnRight input during an update
- **THEN** the tank rotation changes in the requested direction according to the elapsed time
- **WHEN** the tank receives moveForward or moveBackward input during an update
- **THEN** the tank position changes along its current rotation according to the elapsed time

#### Scenario: Arena bounds block tank movement

- **WHEN** an update would move a tank outside the arena bounds
- **THEN** the next `GameState` keeps the tank inside the arena
- **THEN** the tank remains playable on the next update

#### Scenario: Obstacles block tank movement

- **WHEN** an update would move a tank into a blocking obstacle
- **THEN** the next `GameState` prevents the tank from overlapping the obstacle
- **THEN** the tank remains playable on the next update

---
### Requirement: Projectile Combat And Map-Cycle Flow

The local frontend SHALL support local projectile combat, score tracking, round-over pause, same-map next-round reset before a map cycle is complete, map voting after a map cycle is complete, and endless map-cycle continuation. A valid hit SHALL increment the shooter's cumulative score by one and end the current round. Phase 1.5 local update logic SHALL NOT complete a final match winner.

#### Scenario: Firing creates a projectile after reload

- **WHEN** a player's `PlayerInput` has fire intent and that player's tank reload timer is complete during playing status
- **THEN** the next `GameState` contains a new projectile owned by that player
- **THEN** the projectile starts at the firing tank's muzzle and travels along the tank rotation on later playing updates
- **THEN** the firing tank's reload timer prevents immediate repeated firing

#### Scenario: Projectile is removed by obstacle or arena exit

- **WHEN** a projectile overlaps a blocking obstacle or leaves the arena bounds during a playing update
- **THEN** the next `GameState` removes that projectile
- **THEN** no score changes from that projectile

#### Scenario: Projectile hit scores and enters round-over

- **WHEN** a projectile owned by one player overlaps the opposing player's tank during a playing round
- **THEN** the shooter's score increases by one
- **THEN** the `GameState` status becomes round-over
- **THEN** `roundWinnerId` identifies the shooter
- **THEN** tanks, reload timers, and projectiles stop advancing until the user starts the next transition

#### Scenario: Next round keeps same map before map-cycle completion

- **WHEN** a round is over and the completed round number is less than `MatchConfig.roundsPerMap`
- **THEN** the next transition starts round number plus one
- **THEN** `currentMapId` remains unchanged
- **THEN** tanks return to the current map's starting positions
- **THEN** all active projectiles are removed
- **THEN** cumulative scores are preserved
- **THEN** the `GameState` status becomes playing

#### Scenario: Completed map cycle enters map voting

- **WHEN** a round is over and the completed round number equals `MatchConfig.roundsPerMap`
- **THEN** the next transition enters map-vote status
- **THEN** map voting uses the available map ids and required voter ids
- **THEN** no next map cycle starts until voting resolves

#### Scenario: Map vote starts the next map cycle

- **WHEN** map voting selects a map
- **THEN** selected map becomes `currentMapId`
- **THEN** round resets to 1
- **THEN** `mapCycle` increments by one
- **THEN** tanks return to the selected map's starting positions
- **THEN** all active projectiles are removed
- **THEN** cumulative scores are preserved
- **THEN** the `GameState` status becomes playing

#### Scenario: Local update flow does not produce match-over

- **WHEN** a projectile hit occurs on round equal to `MatchConfig.roundsPerMap`
- **THEN** the next `GameState` status is round-over
- **THEN** no winner identity is produced
- **THEN** gameplay continues through map voting rather than match completion

---
### Requirement: Canvas Rendering From GameState

The local frontend SHALL render the local game to HTML Canvas using `GameState` as the rendering source. Rendering MUST show the arena, blocking obstacles, both tanks, tank facing direction, active projectiles, scores, current round within the map cycle, current map identity, map-cycle identity, and game status. Rendering MUST NOT mutate `GameState`.

#### Scenario: Canvas shows current game state

- **WHEN** the render module receives a `GameState` during a playing round
- **THEN** the Canvas displays the arena, all blocking obstacles, both tanks with distinct visual identities, facing direction for each tank, all active projectiles, both cumulative scores, the current round number, the current map identity, and the map-cycle identity

#### Scenario: Canvas remains primary surface during overlays

- **WHEN** the React shell displays pre-match setup, round-over action, or map-vote controls
- **THEN** the Canvas remains the underlying game surface
- **THEN** the overlay does not change the `GameState` used for rendering

#### Scenario: Rendering does not mutate game state

- **WHEN** the render module draws a `GameState` to Canvas
- **THEN** the `GameState` value remains equivalent after rendering
- **THEN** simulation changes occur only through local transition helpers and update logic

---
### Requirement: Local Verification

The local frontend SHALL include local verification for the Phase 1.5 and Phase 1.6 game foundation. Automated tests MUST cover deterministic updates, movement blocking, projectile collision, rounds-per-map setup, selected starting map setup, non-playing status pauses, map catalog shape, map vote resolution, tie-breaker determinism, score changes, round-over, same-map next-round reset, map-cycle-complete voting, selected-map next-cycle reset, score preservation across map cycles, no match-over production, fullscreen layout build integration, and render no-mutation.

#### Scenario: Automated tests verify game rules, setup rules, and voting rules

- **WHEN** the frontend test command runs
- **THEN** tests verify deterministic updates, arena and obstacle blocking, projectile removal, score increment, round-over behavior, same-map next-round behavior before map-cycle completion, map vote pending behavior, unique highest vote resolution, tied highest vote resolution through an injected tie-breaker, selected starting map behavior, selected map next-cycle reset, no match-over production, and non-playing status pause behavior

#### Scenario: Build verifies application integration

- **WHEN** the frontend build command runs after tests pass
- **THEN** the command verifies TypeScript compilation and Vite bundling for the React app, fullscreen gameplay shell, overlay setup UI, pre-match map selection UI, overlay map voting UI, map catalog, map voting helpers, map-cycle transition helpers, and game modules

---
### Requirement: Local Map-Cycle Setup

The local frontend SHALL start local play in pre-match setup before gameplay simulation begins. The setup flow MUST let the user choose rounds per map from 3, 5, or 7 and choose a starting map from the local map catalog. The selected rounds value MUST be stored in a serializable `MatchConfig` value as `roundsPerMap`. The selected starting map MUST be represented by a serializable map id from the local catalog.

#### Scenario: Pre-match setup gates simulation

- **WHEN** the local app first loads or the user starts a new local session
- **THEN** the game status is pre-match
- **THEN** tank movement, reload timers, and projectile movement do not advance
- **THEN** the user sees setup controls for choosing rounds per map and starting map before starting play

#### Scenario: Supported setup creates match config and starts on default map

- **WHEN** the user chooses 5 rounds per map, keeps the default starting map, and starts play
- **THEN** the next `GameState` has status playing
- **THEN** `MatchConfig` contains `roundsPerMap` equal to 5
- **THEN** the first map cycle starts at round 1 on `training-yard`

##### Example: supported rounds per map options

| User choice | `MatchConfig.roundsPerMap` | Play starts |
| ----------- | -------------------------- | ----------- |
| 3 | 3 | yes |
| 5 | 5 | yes |
| 7 | 7 | yes |

#### Scenario: Invalid rounds per map does not start play

- **WHEN** a value outside 3, 5, or 7 is submitted as rounds per map
- **THEN** the game remains in pre-match setup
- **THEN** no gameplay simulation starts from that value

---
### Requirement: Local Map Catalog

The local frontend SHALL define local maps through serializable `MapDefinition` values. Each `MapDefinition` MUST include `mapId`, name, difficulty, arena dimensions, spawn definitions, and blocking obstacles. The local catalog MUST contain at least two maps: `training-yard` and `crossfire`.

#### Scenario: Existing map is available as training-yard

- **WHEN** the local map catalog is loaded
- **THEN** it contains a map with `mapId` training-yard
- **THEN** training-yard contains the arena dimensions, spawn positions, and blocking obstacles from the Phase 1 local map

#### Scenario: Second test map is available for voting

- **WHEN** the local map catalog is loaded
- **THEN** it contains a map with `mapId` crossfire
- **THEN** crossfire contains arena dimensions, spawn positions, and blocking obstacles that differ from training-yard

#### Scenario: Map definition is serializable

- **WHEN** a `MapDefinition` value is copied or serialized
- **THEN** the value contains only primitive values, arrays, and plain objects
- **THEN** the value contains no DOM, Canvas, React, function, or class instance references

---
### Requirement: Phase 1.6 Pre-Match Map Selection

Phase 1.6 SHALL expose the existing local map catalog during pre-match setup so users can choose the starting map before gameplay begins. This phase MUST use the existing serializable `MapDefinition` catalog and MUST NOT introduce database storage, remote map loading, or a map editor.

#### Scenario: Pre-match setup shows available maps

- **WHEN** the local app is in pre-match setup
- **THEN** the UI shows the available starting maps from the local catalog
- **THEN** both `training-yard` and `crossfire` are visible as choices
- **THEN** each visible map choice includes enough metadata for the user to distinguish maps, at minimum map name and difficulty

#### Scenario: Selected starting map starts first map cycle

- **WHEN** the user selects `crossfire` during pre-match setup
- **WHEN** the user chooses a supported `roundsPerMap` value and starts play
- **THEN** the next `GameState` has status playing
- **THEN** `currentMapId` is `crossfire`
- **THEN** round is 1 and `mapCycle` is 1
- **THEN** tanks and obstacles are created from the selected map's `MapDefinition`

#### Scenario: Default starting map remains deterministic

- **WHEN** the user starts play without changing the starting map selection
- **THEN** the first map cycle starts on the default local map, `training-yard`
- **THEN** this default does not prevent the user from selecting `crossfire` before Start

#### Scenario: Post-map-cycle voting remains unchanged

- **WHEN** the first map cycle completes
- **THEN** the game still enters map-vote after the final configured round of the map cycle
- **THEN** voters can still choose among the same eligible local maps
- **THEN** selected map vote resolution still starts the next map cycle with round reset to 1 and scores preserved

##### Example: Phase 1.6 setup outcomes

| Starting map choice | `roundsPerMap` | First `currentMapId` | First round | First `mapCycle` |
| ------------------- | -------------- | -------------------- | ----------- | ---------------- |
| default | 3 | training-yard | 1 | 1 |
| training-yard | 5 | training-yard | 1 | 1 |
| crossfire | 7 | crossfire | 1 | 1 |

---
### Requirement: Local Map Voting

The local frontend SHALL support local map voting only after the current map cycle has completed all configured rounds per map. Each required voter MUST vote for one eligible map. The vote data shape MUST be expandable beyond two players and MUST NOT use p1-specific or p2-specific map vote fields. A completed vote MUST select the unique highest-voted map, or use an injected tie-breaker when more than one map is tied for highest votes.

#### Scenario: Voting waits for all required voters

- **WHEN** map voting has required voters p1 and p2
- **WHEN** only p1 has submitted an eligible map vote
- **THEN** map vote resolution remains pending
- **THEN** no next map cycle starts

#### Scenario: Unique highest vote selects map

- **WHEN** required voters p1, p2, and p3 vote with p1 choosing training-yard, p2 choosing crossfire, and p3 choosing crossfire
- **THEN** the selected map is crossfire
- **THEN** the tie-breaker is not used

#### Scenario: Tied highest votes use injected tie-breaker

- **WHEN** required voters p1 and p2 vote with p1 choosing training-yard and p2 choosing crossfire
- **WHEN** the injected tie-breaker chooses crossfire from the tied maps
- **THEN** the selected map is crossfire
- **THEN** the vote result is reproducible in automated tests

#### Scenario: Invalid vote does not complete voting

- **WHEN** an unknown voter id submits a vote or a required voter submits a map id outside the eligible map list
- **THEN** the vote is ignored or remains invalid for resolution
- **THEN** the map vote state remains pending until all required voters have valid eligible votes

##### Example: vote resolution cases

| Required voters | Votes | Tie-breaker choice | Expected result |
| ---------------- | ----- | ------------------ | --------------- |
| p1,p2 | p1=training-yard | not called | pending |
| p1,p2 | p1=training-yard, p2=training-yard | not called | training-yard |
| p1,p2 | p1=training-yard, p2=crossfire | crossfire | crossfire |
| p1,p2,p3 | p1=training-yard, p2=crossfire, p3=crossfire | not called | crossfire |

---
### Requirement: Local Map-Cycle Lifecycle Views

The local frontend SHALL expose local UI states for pre-match setup, playing, round-over, and map-vote. The UI MUST show rounds per map, current round within the current map cycle, current map identity, current scores, round winner after a scored round, next-round controls before the map cycle is complete, and map voting controls after the map cycle is complete. Phase 1.5 SHALL NOT expose a local match-over state or final match winner.

#### Scenario: Non-final map-cycle round exposes next round

- **WHEN** a projectile hit scores during a playing round where the current round is less than `roundsPerMap`
- **THEN** the game status becomes round-over
- **THEN** gameplay simulation stops advancing
- **THEN** the UI shows the round winner and exposes a command to start the next round on the same current map

##### Example: next round before map vote

- **GIVEN** `MatchConfig.roundsPerMap` is 3
- **GIVEN** the game is playing round 2 on training-yard with scores p1=1 and p2=0
- **WHEN** p2 scores a projectile hit
- **THEN** the game status becomes round-over
- **THEN** scores are p1=1 and p2=1
- **THEN** the next local action starts round 3 on training-yard without entering map-vote

#### Scenario: Final map-cycle round exposes map vote

- **WHEN** a projectile hit scores during a playing round where the current round equals `roundsPerMap`
- **THEN** the game status becomes round-over
- **THEN** gameplay simulation stops advancing
- **THEN** the UI shows the round winner and exposes a command to enter map-vote

##### Example: map vote after completed map cycle

- **GIVEN** `MatchConfig.roundsPerMap` is 3
- **GIVEN** the game is playing round 3 on training-yard
- **WHEN** p1 scores a projectile hit
- **THEN** the game status becomes round-over
- **THEN** the map-vote command is available
- **THEN** no next round starts until map voting resolves

#### Scenario: Map vote starts next map cycle

- **WHEN** the game is in map-vote status and all required voters have submitted valid map votes
- **THEN** the selected map is applied to the next map cycle
- **THEN** tanks spawn from that map's spawn definitions
- **THEN** the round number resets to 1
- **THEN** cumulative scores are preserved
- **THEN** gameplay status becomes playing

---
### Requirement: Roadmap Records Phase 4 Corrective Completion

The roadmap SHALL record `complete-lobby-room-staging-flow` as completed corrective Phase 4 work that verified the served game UI lobby-first staging flow described by Phase 4.

#### Scenario: Corrective archive records verified lobby flow

- **WHEN** `complete-lobby-room-staging-flow` is completed and archived
- **THEN** the Phase 4 roadmap history records the visible served-app lobby-first flow as delivered behavior
- **THEN** the Phase 5 handoff depends on verified ready-to-start staging rooms with capacity 4, 5, or 6
- **THEN** Phase 5 does not depend on unverified lobby behavior

#### Scenario: Corrective archive updates Phase 4 handoff

- **WHEN** `complete-lobby-room-staging-flow` is completed and archived
- **THEN** the Phase 4 roadmap row records completed corrective lobby flow status
- **THEN** the Phase 4 delivered column names the visible served-app lobby-first flow as delivered behavior
- **THEN** the Phase 5 handoff depends on verified ready-to-start staging rooms with capacity 4, 5, or 6

#### Scenario: Roadmap preserves Phase 5 boundary

- **WHEN** Phase 4 corrective work is completed
- **THEN** the roadmap keeps 4-6 player gameplay, spectator mode, hit-player spectating, match records, and deployment in later phases
- **THEN** Phase 4 completion does not require starting 4-6 player gameplay

---
### Requirement: Roadmap Records Phase 4 Lobby UX Refinement

The roadmap SHALL record `separate-lobby-screen-ux` as completed Phase 4 corrective refinement after `complete-lobby-room-staging-flow`. The completed refinement SHALL include the independent lobby screen, independent staging screen, expanded chat panel, and debug-only diagnostics behavior.

#### Scenario: Phase 4 records completed UX corrective work

- **WHEN** `separate-lobby-screen-ux` is completed and archived
- **THEN** the Phase 4 roadmap row records completed UX corrective work
- **THEN** the Phase 4 delivered behavior includes independent lobby and staging screens
- **THEN** Phase 5 remains planned

#### Scenario: UX corrective archive updates Phase 4 handoff

- **WHEN** `separate-lobby-screen-ux` is completed and archived
- **THEN** the Phase 4 roadmap row records completed lobby UX refinement
- **THEN** the delivered behavior includes a lobby-first independent screen, a full-page staging preparation screen, expanded lobby chat, and debug-only diagnostics
- **THEN** the Phase 5 handoff depends on verified ready-to-start staging rooms with capacity `4`, `5`, or `6` from the independent staging screen

#### Scenario: Phase 5 boundary remains preserved

- **WHEN** Phase 4 UX corrective work is completed and archived
- **THEN** the roadmap keeps 4-6 player gameplay, late-join spectators, hit-player spectating, match records, and deployment in later phases
- **THEN** Phase 4 completion does not require starting 4-6 player gameplay

---
### Requirement: Roadmap Records Phase 4 Server Player Panel Completion

The roadmap SHALL record `add-lobby-server-player-panel` as the completed final Phase 4 UX refinement after the archived `separate-lobby-screen-ux` work. Phase 5 SHALL consume the completed Phase 4 lobby/staging handoff without treating Phase 4 as active work.

#### Scenario: Phase 4 records completed server player panel refinement

- **WHEN** `add-lobby-server-player-panel` is completed and archived
- **THEN** the Phase 4 roadmap row records completed UX refinement work for `add-lobby-server-player-panel`
- **THEN** the Phase 4 delivered behavior includes a Server Players panel, status-colored player names, and compact Open Rooms rows
- **THEN** Phase 5 remains planned

#### Scenario: Roadmap clears stale active wording for archived UX work

- **WHEN** `add-lobby-server-player-panel` is completed and archived
- **THEN** the roadmap no longer describes `separate-lobby-screen-ux` as active work
- **THEN** the roadmap delivered column treats `separate-lobby-screen-ux` as archived delivered behavior for independent lobby and staging screens, expanded lobby chat, and debug-only diagnostics
- **THEN** the roadmap identifies `add-lobby-server-player-panel` as the completed final Phase 4 refinement

#### Scenario: Server player panel completion updates Phase 4 handoff

- **WHEN** `add-lobby-server-player-panel` is completed and archived
- **THEN** the Phase 4 roadmap row records completed server player panel refinement
- **THEN** the delivered behavior includes the independent lobby screen, expanded chat, Server Players panel, status-colored player names, compact Open Rooms rows, and full-page staging preparation screen
- **THEN** the Phase 5 handoff depends on verified ready-to-start staging rooms with capacity `4`, `5`, or `6` from the refined lobby and independent staging screen

#### Scenario: Phase 5 boundary remains preserved

- **WHEN** Phase 4 server player panel refinement is completed and archived
- **THEN** the roadmap keeps 4-6 player gameplay, late-join spectators, hit-player spectating, match records, and deployment in later phases
- **THEN** Phase 4 completion does not require starting 4-6 player gameplay

---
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

---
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

---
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
