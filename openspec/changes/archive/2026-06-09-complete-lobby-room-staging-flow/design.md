## Context

`add-lobby-room-staging` has been archived, but the user checked the actual game and reported that the Phase 4 playable workflow is still missing. The current roadmap also still records Phase 4 as active, and the current `lobby-room-staging` spec Purpose still contains archive-generated placeholder wording. This change is corrective Phase 4 work: complete the actual lobby-first multiplayer entry flow before any Phase 5 proposal for 4-6 player gameplay.

Existing foundations that apply can reuse:

- Phase 2 realtime server and diagnostic socket count behavior.
- Phase 3 1v1 room game loop, with the explicit boundary that Phase 4 does not extend it into 4-6 player gameplay.
- Existing lobby event contracts, server lobby manager, browser lobby client, and partial UI where they satisfy the observable served-app workflow.

## Goals / Non-Goals

**Goals:**

- Make the served game UI expose a usable lobby-first multiplayer entry flow.
- Let players set display names, chat in the lobby, create 4/5/6-player staging rooms, and join from a visible room list.
- Move room participants into a room staging preparation page with visible participants, hoster marker, ready states, Ready, Exit Room, and hoster-only Kick controls.
- Reach ready-to-start only when the configured capacity is full and all participants are ready.
- Surface kicked and room-closed notifications, then return affected players to lobby.
- Preserve local-only play when realtime is unavailable.
- Keep diagnostic realtime socket status separate from lobby players, room participants, and readiness.
- Correct roadmap and current specs so Phase 4 status, handoff, and acceptance criteria match the actual completed behavior.

**Non-Goals:**

- No Phase 5 4-6 active tank gameplay model.
- No late-join spectator mode, hit-player spectating, spectator view, or spectator controls.
- No match records, database persistence, durable identity, authentication, or deployment configuration.
- No conversion of the Phase 3 p1/p2 room game loop into 4/5/6 player gameplay.

## Decisions

### Complete the actual served-app lobby workflow before Phase 5

Phase 4 completion is measured by what a user can operate in the served game UI. Event contracts, server unit tests, or hidden diagnostic UI are not enough by themselves.

Alternative considered: proceed to Phase 5 and let Phase 5 fill in the missing UI. That would mix multiplayer game model work with lobby UX work and make the Phase 4 roadmap handoff unreliable.

### Make lobby-first multiplayer entry explicit in the game UI

The primary multiplayer path is a visible lobby surface with player name, chat, Create Room, room list, and staging controls. Legacy direct room id join can remain only as secondary diagnostic or compatibility UI that does not replace or hide the lobby-first path.

Alternative considered: keep direct room id entry as the primary multiplayer path. That does not satisfy the Create Room and room list requirements and does not naturally support a preparation page.

### Keep diagnostic socket status separate from lobby player state

`server:client-count` remains diagnostic Socket.IO status. Lobby player count, room joined count, participants, ready count, hoster, and notifications come from lobby/staging state records and shared lobby events.

Alternative considered: infer players from connected socket count. That mixes diagnostic sockets, legacy room sockets, and reconnect timing into player semantics.

### Stop Phase 4 at ready-to-start staging

A full room with every participant ready reaches `ready-to-start` and remains a staging handoff. It does not create a 4/5/6 player `GameState`, start gameplay ticks, assign extra p1/p2-like slots, or show spectator mode.

Alternative considered: let a full ready room start the current 1v1 server game loop. That would incorrectly map 4/5/6-player rooms onto the Phase 3 p1/p2 model.

### Verify through both protocol tests and real browser workflow

Protocol tests remain useful for server and client state transitions, but this corrective change requires a served-app browser smoke or equivalent automated browser test that exercises visible lobby-first UI. Verification covers at least four player sessions for 4-player room creation, joining, ready, kick of a non-ready participant, hoster exit, and notification return to lobby.

Alternative considered: rely only on Socket.IO integration tests. That misses the actual failure reported by the user: artifacts and code can exist while the game UI still lacks a usable flow.

## Implementation Contract

Observable behavior:

- When the built app is served through the realtime server, a user can see and use a lobby-first multiplayer flow without manually typing a pre-existing room id.
- A player can set a display name from the lobby and see lobby presence update through lobby state.
- A player can send non-empty lobby chat and see recent chat in the lobby.
- A player can create a room with capacity 4, 5, or 6; capacity 4 is the default UI choice.
- The room list shows joinable rooms with room name or id, hoster display name, joined count, capacity, and staging status.
- A joining player enters the room staging page and sees every participant, hoster marker, and ready or waiting state.
- Ready remains disabled or clearly inert after the current participant is ready.
- A full room where all participants are ready reaches ready-to-start and does not start gameplay.
- The hoster can kick a non-ready participant; non-hosters cannot kick; ready participants cannot be kicked.
- A non-hoster Exit Room returns that player to the lobby and keeps the room open for others.
- Hoster Exit Room or hoster disconnect closes the room, notifies participants, removes the room from the list, and returns participants to lobby.
- Kicked and room-closed notifications are visible in the game UI long enough to verify them.
- Local-only pre-match setup and local gameplay remain usable when the realtime server is unavailable.

Interface and data shape:

- Shared lobby events use the existing `REALTIME_EVENTS` contract for profile, lobby state, chat, create room, join lobby room, staging state, room ready, leave room, kick, room closed, room kicked, and lobby error events.
- Lobby room capacities are restricted to 4, 5, and 6.
- Lobby and staging payloads remain JSON-safe and contain no DOM, React, Socket.IO instance, timer handle, function, or class instance references.
- Diagnostic realtime status continues to use `server:client-count` and remains labeled as socket count or equivalent wording.

Failure modes:

- Empty display names normalize to a default session display name rather than removing the player.
- Empty lobby chat does not broadcast and does not disconnect the sender.
- Unsupported room capacity emits invalid-payload and creates no room.
- Joining a missing, full, or non-waiting room emits a lobby error and keeps the caller in lobby or current valid state.
- Realtime unavailable state surfaces as a lobby/realtime error state while preserving local-only play.

Acceptance criteria:

- `npm run build` passes.
- Relevant Vitest suites pass for shared events, browser lobby client state, server lobby/staging behavior, and existing room game loop boundary behavior.
- A served-app browser smoke or equivalent automated browser test verifies four player sessions can set names, create a 4-player room, join from the room list, ready, kick a non-ready participant, receive kicked notification, rejoin or continue with participants as needed, and receive room closed notification after hoster exit.
- `spectra analyze complete-lobby-room-staging-flow --json` has no Critical or Warning findings.
- `spectra validate complete-lobby-room-staging-flow` passes.
- Search confirms no question-mark mojibake pattern or replacement character appears in the new change artifacts or updated current specs.

Scope boundaries:

- In scope: current specs, roadmap correction, frontend lobby/staging UI flow, browser lobby client behavior, shared lobby contracts if needed, server lobby/staging behavior if needed, tests and browser smoke verification.
- Out of scope: Phase 5 multi-player gameplay, spectators, match records, persistence, authentication, deployment.

## Risks / Trade-offs

- [Risk] Existing code can contain partial lobby UI, creating false confidence during apply. Mitigation: every task verifies observable served-app behavior, not only file presence.
- [Risk] Multi-client browser smoke can be brittle in the local automation environment. Mitigation: pair it with deterministic Socket.IO integration tests and document any browser-tool limitation explicitly when a fallback is used.
- [Risk] Keeping legacy direct room join visible can confuse users. Mitigation: make lobby-first flow the primary multiplayer path and keep diagnostic controls visually secondary or separate.
- [Risk] Ready-to-start without gameplay can feel like a dead end. Mitigation: treat it as the explicit Phase 5 handoff and do not add placeholder gameplay.
