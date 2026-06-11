## Context

Phase 2 introduced `server:client-count` as a lightweight realtime status signal. The server currently derives that number from connected Socket.IO sockets, but the browser HUD labels it as `Clients`, which can be read as browser windows, players, or users.

Phase 3 added a separate room gameplay Socket.IO client. A browser page can therefore have one realtime status socket and, after joining a room, one room gameplay socket. When pages close abruptly, Socket.IO disconnect detection can also lag until the browser sends a close frame or the server heartbeat timeout expires.

## Goals / Non-Goals

**Goals:**

- Make the existing client-count event explicitly mean connected Socket.IO sockets.
- Make the browser HUD label match the server contract.
- Add page lifecycle disconnects for active realtime and room sockets.
- Keep room slot cleanup authoritative on the server and verify assigned slots and empty rooms are cleaned after disconnects.
- Update the roadmap so Phase 4 starts from the corrected Phase 3 behavior.

**Non-Goals:**

- Do not add login, session identity, user identity, or durable browser identity.
- Do not merge the realtime status socket and the room gameplay socket.
- Do not rename the existing `server:client-count` event or change its payload shape.
- Do not tune Socket.IO heartbeat intervals as the primary fix.
- Do not add persistence for connections, rooms, players, or match records.
- Do not guarantee immediate cleanup for process crashes, network loss, or browser exits that prevent all lifecycle events; those cases remain eventual Socket.IO disconnect or timeout cleanup.

## Decisions

### Preserve ServerClientCountPayload As A Socket Count Contract

`ServerClientCountPayload` remains the shared event payload for `server:client-count` with `connectedClients` and `clientIds`. The meaning is clarified to connected Socket.IO sockets on the realtime namespace, not human users, browser windows, room players, or active rooms.

This preserves compatibility with the Phase 2 event contract and avoids adding identity concepts before the project has authentication or sessions. A player-count payload was rejected because room players are a different concept and are already represented by room state payloads.

### Label Realtime HUD As Sockets, Not Clients

The browser HUD will label the count as sockets or an equivalent exact term. Connected/disconnected status remains visible, and local-only gameplay remains usable without a realtime server.

This keeps the status useful for debugging while avoiding the misleading interpretation that two browser windows must always display exactly two clients. Adding a separate player-count HUD is out of scope because room state already exposes assigned players and Phase 4 is focused on match records.

### Add Page Lifecycle Disconnects For Realtime And Room Clients

The React shell will register a small lifecycle cleanup handler for `pagehide` and `beforeunload`. The handler will idempotently call disconnect on the realtime status client and room gameplay client when those objects exist. The implementation must not depend only on React component unmount, because tab close and navigation paths can bypass normal component cleanup timing.

`visibilitychange` is not used as the disconnect trigger because background tabs are still valid connected clients. `sendBeacon` is not used because Socket.IO already owns the transport and the server cleanup path is socket disconnect.

### Keep Room Cleanup On Room Socket Disconnect

The room server remains responsible for releasing player slots, stopping authoritative ticks, broadcasting abandoned or waiting state to any remaining assigned client, and removing empty rooms. Client lifecycle cleanup is an optimization for faster disconnect delivery, not the source of truth.

A client-only cleanup command was rejected because untrusted or abruptly closed clients cannot be relied on to release server resources. The existing socket disconnect path is the correct authority boundary.

### Record Phase 3 Correction In The Roadmap

The roadmap will record this corrective refinement in the Phase 3 current summary, timeline, and Phase 4 handoff. Future proposals that start from `tank-game-roadmap` must discover that Phase 3 uses socket-count semantics and server-owned room disconnect cleanup.

## Implementation Contract

Behavior:

- The realtime HUD displays the connected Socket.IO socket count with wording that does not imply human clients or players.
- `server:client-count` continues to broadcast on socket connect and disconnect lifecycle changes.
- Browser page lifecycle cleanup calls disconnect on active realtime and room clients during `pagehide` and `beforeunload` when the browser permits the handler to run.
- Room socket disconnect releases the assigned `p1` or `p2` slot, stops authoritative tick advancement for rooms without two assigned players, broadcasts the changed room status when one assigned client remains, and removes or immediately deactivates empty rooms.

Interface and data shape:

- `ServerClientCountPayload` remains `{ connectedClients: number; clientIds: string[] }`.
- `connectedClients` means the number of currently connected Socket.IO sockets included in the server count.
- `clientIds` contains serializable Socket.IO socket id values for the same counted sockets.
- Realtime and room client disconnect methods must be safe to call more than once and safe to call before a socket has connected.
- No new public event name, database schema, route, or dependency is introduced.

Failure modes:

- If a browser exits without running lifecycle handlers, stale sockets can remain visible until Socket.IO disconnect or heartbeat timeout processing completes.
- If the realtime server is unavailable, the frontend still reports disconnected or unavailable realtime status and local gameplay continues.
- If a disconnected room client was assigned to a slot, the server cleanup path remains responsible for clearing that slot even when the browser cleanup handler did not run.

Acceptance criteria:

- Automated tests verify that explicit Socket.IO disconnects update `server:client-count` with the reduced socket count.
- Automated tests verify that room disconnect cleanup releases assigned slots and removes or deactivates empty rooms.
- The frontend build validates the lifecycle cleanup and shared event types.
- Manual smoke verification opens two browser pages, observes the HUD label as socket count, closes pages, reopens pages, and confirms the count semantics are no longer presented as a player/window count.
- `spectra analyze clarify-socket-count-and-disconnect-cleanup --json` has no Critical or Warning findings.
- `spectra validate clarify-socket-count-and-disconnect-cleanup` passes.

Scope boundaries:

- In scope: wording, browser lifecycle disconnect calls, tests around explicit socket disconnects, room cleanup verification, and roadmap/spec updates.
- Out of scope: auth, user identity, room persistence, match persistence, deployment tuning, heartbeat configuration changes, and socket architecture consolidation.

## Risks / Trade-offs

- Browser lifecycle events are not guaranteed for every exit path -> server disconnect and heartbeat timeout cleanup remains the authoritative fallback.
- Keeping two sockets per room page can still produce counts above the number of browser windows -> the HUD wording and specs make this explicit rather than hiding it.
- Changing the label from clients to sockets is more technical -> this is acceptable because the HUD is a developer/debug status surface in the current local MVP.
- Leaving the event name as `server:client-count` preserves compatibility but carries historical wording -> the payload contract and UI label clarify semantics without a breaking event rename.
