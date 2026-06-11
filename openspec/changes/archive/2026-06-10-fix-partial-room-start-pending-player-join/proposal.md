## Why

Phase 5 currently treats a 4/5/6 room capacity as the required number of players before gameplay can start. That blocks a capacity 4 room with two ready players, while the intended behavior is that capacity is the maximum player count, two or more ready participants can start, and later players can join the next round.

## What Changes

- Change the lobby staging ready gate so gameplay can start when at least two current participants are present and every current participant is ready; capacity remains the maximum active player slots.
- Add pending player behavior for playing rooms that still have open capacity: late joiners watch the current round without input, ready, or map vote authority, then automatically become active players at the next round or next map cycle start.
- Keep spectator behavior, but only for late joiners after active players plus pending reservations have reached room capacity.
- Fix the served browser lobby-to-gameplay handoff so gameplay events started from lobby staging reach the actual UI room state rather than relying on a separate or test-only socket path.
- Fix non-hoster Exit Room state cleanup so a joined player can leave staging and does not remain stuck in stale staging UI after Ready or Exit Room.
- Update the Phase 5 roadmap and specs to remove the no-longer-correct full-room start gate and late-join-always-spectator rule.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- lobby-room-staging: Change capacity, ready gate, playing room join, and non-hoster exit requirements.
- room-game-loop: Change multiplayer room start, pending-player role, round/map-cycle promotion, command gating, browser handoff, and verification requirements.
- tank-game-roadmap: Update Phase 5 current behavior, Phase 6 handoff, and spec sync status for partial start and pending player join.

## Impact

- Affected code:
  - Modified: server/lobby.ts
  - Modified: server/rooms.ts
  - Modified: server/gameLoop.ts
  - Modified: server/realtime.ts
  - Modified: server/events.ts
  - Modified: src/realtime/events.ts
  - Modified: src/realtime/lobbyClient.ts
  - Modified: src/realtime/roomClient.ts
  - Modified: src/App.tsx
  - Modified: src/game/defaultState.ts
  - Modified: src/game/match.ts
  - Modified: src/game/update.ts
  - Modified: src/styles.css
  - Modified: server/__tests__/lobbyStaging.test.ts
  - Modified: server/__tests__/roomGameLoop.test.ts
  - Modified: server/__tests__/variablePlayerRoomsSpectators.test.ts
  - Modified: src/realtime/__tests__/lobbyClient.test.ts
  - Modified: src/realtime/__tests__/roomClient.test.ts
  - New: src/realtime/__tests__/pendingPlayerClient.test.ts
  - Removed: none
- Affected APIs and contracts:
  - ServerRoomJoinedPayload role semantics add pending-player in addition to player and spectator.
  - ServerRoomStatePayload exposes pending player snapshots separately from active players and spectators.
  - No new runtime dependency is planned.
