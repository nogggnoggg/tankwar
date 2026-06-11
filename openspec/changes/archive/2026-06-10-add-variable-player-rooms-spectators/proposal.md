## Why

Phase 4 already lets players create 4/5/6-player rooms, fill staging slots, and reach ready-to-start, but gameplay still inherits the Phase 3 two-player room loop. Phase 5 is needed now so a full staged room can actually start a multi-player match, and so players who arrive late or are hit have a defined spectator experience instead of being rejected or left in an unclear state.

## Existing Completed Behavior / Overlap Check

The following behavior already exists and is reused by this proposal rather than rebuilt: lobby display names, lobby chat, Create Room, room capacity validation for 4/5/6, visible room list, independent staging page, ready gate to `ready-to-start`, exit/kick/close notifications, Server Players panel, and Local Practice entry.

The current code still has the Phase 3 gameplay boundary: `PlayerId` is only `p1 | p2`, `PLAYER_IDS` contains only `p1` and `p2`, room gameplay assigns only two player slots, `ServerRoomJoinedPayload.playerId` is non-null, there is no spectator role, and `ServerMatchEndedPayload` still uses winner/loser fields. Phase 5 should therefore consume the completed Phase 4 staging flow and add multiplayer gameplay/spectator behavior on top of it.

## What Changes

- Start server-authoritative gameplay from already completed full ready-to-start staging rooms with capacity 4, 5, or 6.
- Extend the game model, update loop, rendering, room events, and browser room UI from fixed p1/p2 assumptions to variable player slots for the room capacity.
- Route players who join a room after gameplay starts into spectator mode without mutating active player slots or readiness state.
- Move players hit during a round into a spectating state until the round ends, while keeping remaining active players in the round.
- Define a multi-player round and match result shape that Phase 6 match records can persist instead of the older 1v1 winner/loser payload.
- Add automated and served-browser verification for 4-player, 5-player, 6-player, late-join spectator, and hit-player spectating flows.

## Non-Goals

- Persisting match records, leaderboards, or player account history is reserved for Phase 6.
- Rebuilding completed Phase 4 lobby/staging behavior is out of scope except for the narrow handoff needed to start gameplay and allow spectator joins to in-progress rooms.
- Adding remote map storage, a map editor, or database-backed room storage is out of scope.
- Supporting player capacities outside 4, 5, or 6 is out of scope.
- Replacing the local-only practice flow is out of scope; it remains a browser-local 1v1 mode.

## Capabilities

### New Capabilities

- `variable-player-rooms-spectators`: Defines Phase 5 multi-player room gameplay, variable player slots, spectator roles, hit-player spectating, multi-player result payloads, and verification.

### Modified Capabilities

- `realtime-server`: Extend realtime event contracts and lifecycle behavior for multi-player room state, spectators, and multi-player result payloads.
- `room-game-loop`: Supersede the Phase 3 1v1-only room gameplay boundary with 4/5/6-player server-authoritative room loops while preserving current local practice behavior.
- `lobby-room-staging`: Narrowly extend the completed Phase 4 staging handoff so ready-to-start rooms enter Phase 5 gameplay and late joins to in-progress rooms become spectators.
- `tank-game-roadmap`: Record the Phase 5 completion contract and handoff to Phase 6 multi-player match records.

## Impact

- Affected specs: variable-player-rooms-spectators, realtime-server, room-game-loop, lobby-room-staging, tank-game-roadmap
- Affected code:
  - New: server/__tests__/variablePlayerRoomsSpectators.test.ts, src/realtime/__tests__/spectatorClient.test.ts
  - Modified: server/events.ts, server/gameLoop.ts, server/index.ts, server/lobby.ts, server/rooms.ts, server/__tests__/lobbyStaging.test.ts, server/__tests__/roomGameLoop.test.ts, src/App.tsx, src/game/types.ts, src/game/defaultState.ts, src/game/match.ts, src/game/render.ts, src/game/update.ts, src/game/__tests__/matchFlow.test.ts, src/game/__tests__/render.test.ts, src/game/__tests__/update.test.ts, src/realtime/events.ts, src/realtime/lobbyClient.ts, src/realtime/roomClient.ts, src/realtime/__tests__/events.test.ts, src/realtime/__tests__/lobbyClient.test.ts, src/realtime/__tests__/roomClient.test.ts, src/styles.css
  - Removed: none
