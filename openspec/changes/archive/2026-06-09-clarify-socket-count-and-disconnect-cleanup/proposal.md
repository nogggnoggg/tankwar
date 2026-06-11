## Problem

The realtime HUD currently displays `Clients` as if the number represented browser windows or human players. The server actually broadcasts the number of connected Socket.IO sockets, so quick tab close and reopen flows can briefly show larger values such as 3 or 4 while old sockets are still disconnecting or timing out.

## Root Cause

The Phase 2 realtime server counts all active Socket.IO sockets for `server:client-count`, while the browser can maintain a realtime status socket and, after joining a room, a separate room gameplay socket. Browser page exits also rely on normal socket close behavior; abrupt exits may not be observed by the server until Socket.IO disconnect or heartbeat timeout processing runs.

## Proposed Solution

- Clarify the current contract so `server:client-count.connectedClients` is explicitly a Socket.IO socket count, not a player count, room count, or browser-window count.
- Update the browser realtime HUD label to communicate socket-count semantics instead of implying a human client count.
- Add browser page lifecycle cleanup so active realtime and room sockets are disconnected when `pagehide` or `beforeunload` fires.
- Keep room disconnect cleanup server-owned: when a room socket disconnects, the assigned slot is released, the active loop stops, and an empty room is removed or made immediately inactive.
- Record the corrective refinement in the roadmap so Phase 4 reads the final Phase 3 behavior from the normal roadmap entry point.

## Non-Goals

Non-goals are recorded in `design.md` because this change crosses the realtime client, room client, server cleanup, and roadmap handoff boundaries.

## Success Criteria

- The UI no longer labels the Socket.IO socket count as a plain human client count.
- The shared realtime spec states that `server:client-count` reports connected Socket.IO sockets and socket ids.
- Browser page lifecycle cleanup actively disconnects realtime and room sockets where the browser allows it.
- Room disconnect handling releases assigned room slots and stops or removes empty room resources.
- Automated tests and manual smoke guidance verify explicit disconnect count updates and room cleanup behavior.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `realtime-server`: Clarify socket-count semantics and browser lifecycle disconnect expectations.
- `room-game-loop`: Tighten room socket disconnect and empty room cleanup requirements.
- `tank-game-roadmap`: Record this corrective Phase 3 refinement and Phase 4 handoff.

## Impact

- Affected specs: realtime-server, room-game-loop, tank-game-roadmap
- Affected code:
  - Modified: src/App.tsx
  - Modified: src/realtime/socketClient.ts
  - Modified: src/realtime/roomClient.ts
  - Modified: server/__tests__/realtimeServer.test.ts
  - Modified: server/__tests__/roomGameLoop.test.ts
  - New: none
  - Removed: none
