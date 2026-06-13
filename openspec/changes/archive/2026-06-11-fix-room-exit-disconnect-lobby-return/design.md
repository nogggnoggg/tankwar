## Context

?? TankWar ? multiplayer flow ? lobby socket ?????? lobby ????? staging room?ready ???? Socket.IO connection ????? server-authoritative gameplay room??????? debug direct room client ? lobby-started room client ????? gameplay ????????? room state ???? roomId ???

???????? active player disconnect ?? playing room abandoned???? page lifecycle disconnect ???? room cleanup?????????? Lobby ? client:leave-room ????? lobby manager ? gameplay ?????????? staging hoster close ???

## Goals / Non-Goals

**Goals:**

- Active player ? playing room ?? Lobby ?????????? server-owned player slot?? room ?? abandoned?????? room clients?
- Pending player ? spectator ? Lobby ??????????? pending reservation ? spectator record???? active GameState?
- Gameplay ?????hoster ??? staging hoster close semantics?hoster ? active player ???
- ?? Lobby ???? active player?pending player?spectator ???? lobby screen??? stale roomId ?? gameplay?
- ?? Local Practice?New Session consensus?match-ended payload?pending promotion?spectator command rejection ??????

**Non-Goals:**

- ??? room migration?host migration?reconnect takeover?durable room storage ? account identity?
- ??? Socket.IO event ????? client:leave-room?server:room-state?server:lobby-state?server:room-closed?server:room-error?
- ??? match records???? Phase 6 persistence handoff?
- ?? UI visual design beyond states required to leave gameplay and reach lobby.

## Decisions

### Role-Based Gameplay Leave Cleanup

Decision: gameplay room cleanup ? leaving socket ? room manager ?? role ??????? lobby hoster ?????Active player leave/disconnect releases the active slot, clears New Session consensus, stops the loop, and abandons the room when any client remains. Pending-player and spectator leave/disconnect only remove that role-specific record.

Rationale: room-game-loop ??? gameplay ? authoritative owner?? lobby manager ?? active gameplay lifecycle ?? staging policy ???????????

Alternative considered: hoster leaving during gameplay closes the room and returns everyone to lobby. This was rejected because the current room-game-loop contract already defines active player disconnect as abandoned state, and closing the lobby room would skip the server:room-state evidence remaining clients need.

### Reuse Existing Leave Event

Decision: use client:leave-room for explicit Lobby exits from staging, active gameplay, pending-player mode, and spectator mode. The server dispatches to lobby staging cleanup or room gameplay cleanup according to the current room status and socket role.

Rationale: the existing event already communicates user intent to leave a room. Adding a second leave event would increase client/server branching without adding a distinct behavior.

Alternative considered: disconnect the socket when Lobby is clicked. This was rejected because the user wants to return to the lobby while keeping the lobby connection available for room lists, players, and chat.

### Frontend Clears Room Mode On Lobby Return

Decision: the visible Lobby action sends leave-room when connected, then clears local room-mode state used by activeScreen. The lobby client also clears room state when server lobby state confirms membership loss or when room-specific close/kick/leave/disconnect state makes the previous room invalid.

Rationale: server cleanup and local screen selection are separate concerns. The server must receive leave intent, but the local browser must not keep stale roomId values that force gameplay rendering.

Alternative considered: wait for a dedicated server acknowledgement before changing screens. This was rejected because no new event is needed, and a transient network delay would keep the UI trapped despite the user's explicit navigation intent.

### Keep Room Abandonment Visible To Remaining Clients

Decision: remaining clients in a room abandoned by active player leave/disconnect keep receiving server:room-state with roomStatus abandoned, and their Lobby action remains enabled so they can return to lobby.

Rationale: abandoned state is useful evidence that gameplay stopped server-side. Automatically pushing all remaining clients to lobby would hide the reason the match ended and would add a new forced-navigation behavior.

Alternative considered: server sends server:room-closed to every remaining gameplay client. This was rejected because server:room-closed is a staging room close notification and does not carry room gameplay state.

## Implementation Contract

Behavior: In a playing room, explicit Lobby exit and abrupt Socket.IO disconnect release the same server-owned membership for the leaving role. Active player exits abandon the match and stop ticks; pending-player and spectator exits leave active gameplay unchanged. The leaving browser returns to the lobby screen and does not retain controls for the previous room.

Interface / data shape: No new event names or payloads are introduced. Existing client:leave-room continues to carry roomId. Existing server:room-state carries roomStatus abandoned and updated players, pendingPlayers, spectators, readyPlayerIds, newSessionRequest, and gameState. Existing server:lobby-state continues to expose room list and lobby player presence.

Failure modes: If client:leave-room is emitted while the socket is disconnected, the browser still clears local room-mode state and returns to lobby. If the server receives a duplicate leave/disconnect for the same socket, cleanup is idempotent and leaves no duplicate room records. If an active room becomes empty, the server removes the room and stops its loop instead of broadcasting stale state.

Acceptance criteria:

- Server tests prove active player explicit leave from playing room abandons the room and broadcasts to remaining clients.
- Server tests prove hoster explicit leave or disconnect after gameplay start follows active player cleanup, not staging close-room cleanup.
- Server tests prove pending-player and spectator explicit leave remove only their own records and preserve GameState.
- Frontend realtime tests prove the Lobby action or membership loss clears room-mode state so activeScreen can render lobby.
- Existing test commands npm test and npm run build pass after implementation.

Scope boundaries:

- In scope: server/lobby.ts routing for client:leave-room after gameplay start, server/rooms.ts leave cleanup, frontend room-state clearing in App and realtime clients, focused tests for these paths.
- Out of scope: new storage, new event contracts, deployment, match history, reconnect ownership, host migration, New Session consensus changes, Local Practice behavior changes.

## Risks / Trade-offs

- [Risk] Clearing local room state immediately after Lobby click could hide a late server error. -> Mitigation: the server path is idempotent and lobby state remains the source of room list truth; errors can still surface through lobby error state when emitted.
- [Risk] Lobby manager and room manager both observe the same socket disconnect. -> Mitigation: role-based room cleanup must tolerate duplicate calls and use current socket data plus room records to avoid double removal.
- [Risk] Existing tests may assume hoster close semantics for all room statuses. -> Mitigation: keep staging hoster close unchanged and add playing-room-specific tests so the boundary is explicit.
- [Risk] Remaining clients see abandoned state instead of automatic lobby navigation. -> Mitigation: keep Lobby action enabled in abandoned room state and verify it returns to lobby.
