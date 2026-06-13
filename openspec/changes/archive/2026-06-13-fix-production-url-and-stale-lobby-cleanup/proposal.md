## Problem

Phase 7 deployed the Zeabur MVP on the volume-backed `tankwar-persistent` service, but players can still open the legacy direct-deploy URL `https://tankwar.zeabur.app`. Public lobby validation also left residue: room `Persistent Vertical 178134569453` and player `Persist A`, so production cleanup is not yet a clean-lobby baseline.

## Root Cause

The canonical URL has not been moved to the volume-backed service, and the legacy non-volume service has not been removed or disabled. Lobby and room specs already require leave, disconnect, return-to-lobby, and empty-room cleanup, but the public residue shows at least one production path is still open across host leave, browser close, Socket.IO timeout, return-to-lobby state clearing, server player presence removal, and room registry cleanup.

## Proposed Solution

- Move the canonical play URL `https://tankwar.zeabur.app` to the volume-backed service, or otherwise make that URL point only at the service with `/data` mounted and `MATCH_RECORDS_FILE=/data/match-records.json` configured.
- Remove or disable the legacy direct-deploy non-volume service so players and docs no longer see it as a usable persistent baseline.
- Clear the current public deployment residue and harden server-side cleanup for host leave, browser close, disconnect timeout, visible Lobby action, pending-player leave, and spectator leave.
- Update deployment docs, Claude handoff docs, and the `tank-game-roadmap` current spec so apply/archive records the canonical URL fix, legacy service handling, stale lobby cleanup, and final public validation.

## Success Criteria

- `https://tankwar.zeabur.app` is the correct volume-backed play URL, and health check, Socket.IO smoke, and browser lobby/staging/gameplay validation pass on that canonical URL.
- `https://tankwar-persistent.zeabur.app` is no longer the only correct entry point; if it still exists, docs describe it as a service URL or transitional alias rather than the player-facing primary URL.
- The legacy non-volume service no longer provides a confusing player entry point; if Zeabur prevents immediate deletion, the implementation removes its public domain or records an equivalent verifiable disable action.
- A fresh public lobby does not show `Persistent Vertical 178134569453`, `Persist A`, or any other stale validation room/player.
- Automated tests cover explicit Lobby return, host leave after gameplay start, abrupt disconnect/timeout cleanup, pending-player leave, spectator leave, and empty gameplay room removal.
- Apply/archive updates `openspec/specs/tank-game-roadmap/spec.md` so the next proposal can discover the production URL cleanup and stale lobby cleanup status from the Roadmap alone.

## Non-Goals

- No login, account system, durable player identity, or persistent lobby room storage.
- No database-backed match records; the MVP keeps the `/data/match-records.json` contract.
- No Redis, Socket.IO adapter, multi-instance room state, or horizontal scaling work.
- No custom domain registration or purchase automation; this change only handles the existing Zeabur public URLs/domains.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `deployment`: Canonical production URL and service cleanup requirements change so the player-facing URL points at the volume-backed service and the legacy non-volume URL is removed or disabled.
- `lobby-room-staging`: Lobby presence and room list cleanup requirements change to explicitly reject stale validation rooms/players after leave, disconnect, timeout, and return-to-lobby paths.
- `room-game-loop`: Room cleanup requirements change to require idempotent leave/disconnect cleanup across active player, hoster, pending-player, and spectator roles, including empty gameplay room deletion.
- `realtime-server`: Realtime lifecycle requirements change to require stale player/session cleanup on explicit disconnect, browser lifecycle disconnect, and Socket.IO timeout fallback.
- `tank-game-roadmap`: Roadmap handoff requirements change so apply/archive records the completed production URL cleanup, legacy service disposal, stale lobby cleanup, and verified canonical URL.

## Impact

- Affected specs: `deployment`, `lobby-room-staging`, `room-game-loop`, `realtime-server`, `tank-game-roadmap`
- Affected code:
  - Modified: `server/lobby.ts`, `server/rooms.ts`, `server/realtime.ts`, `src/App.tsx`, `src/realtime/lobbyClient.ts`, `src/realtime/roomClient.ts`, `docs/deployment/zeabur.md`, `CLAUDE.md`, `openspec/specs/tank-game-roadmap/spec.md`
  - New: none expected
  - Removed: none expected
- Affected tests:
  - Modified: `server/__tests__/lobbyStaging.test.ts`, `server/__tests__/roomGameLoop.test.ts`, `server/__tests__/variablePlayerRoomsSpectators.test.ts`, `server/__tests__/realtimeServer.test.ts`, `src/realtime/__tests__/lobbyClient.test.ts`, `src/realtime/__tests__/roomClient.test.ts`
- Affected operations: Zeabur service/domain binding for canonical URL, legacy service disable/delete or public-domain removal, and public deployment smoke/browser validation.
