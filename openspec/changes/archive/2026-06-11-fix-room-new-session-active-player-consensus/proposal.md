## Problem

多人房間 gameplay 中的 `New Session` 目前會讓按下按鈕的單一瀏覽器直接離開房間、重置成本地 session，並可能在新的 map 上以本地 host 方繼續遊玩。其他 active players 不會跟著切換，導致同一個房間的 server-authoritative gameplay 和該玩家的本地畫面分裂。

## Root Cause

`New Session` 仍走 local-only reset path：前端直接清除 room client state、斷開 room socket，並切到 local screen。房間 server 目前只有下一回合 `ready` 與 map-cycle `map-vote` 的多人同步門檻，沒有「重新開始整個 room session」的 server-authoritative request / agree contract。

## Proposed Solution

- 將 room mode 的 `New Session` 改成 server-mediated consensus flow，而不是直接執行 local reset。
- 新增 room-level new-session request / agree contract：任何目前 active player 可以提出 New Session；只有目前 active players 需要同意。
- server 追蹤 request 狀態與 active-player agreement set，並在所有目前 active players 都 agree 後，統一重建 room `GameState`、清除上一場 match-ended 狀態、保留房間與 active roster，然後 broadcast 給所有 room clients。
- pending players 與 spectators 可以看到狀態，但不計入同意門檻，也不能推進或重置 room session。
- room mode UI 顯示 pending New Session 狀態、已同意玩家、自己的 Agree action；Local Practice 保留原本立即 `New Session` 行為。

## Success Criteria

- 在 room mode 中，單一 active player 按 `New Session` 不會離開 room、不會切到 local-only session，也不會單獨更換 map 或變成本地 host 方。
- `New Session` request 在所有目前 active players agree 前，不會重建 server room `GameState`。
- 所有目前 active players agree 後，server 對同一個 room broadcast 同一份新 `GameState`，所有 active players 同步進入新 session。
- pending players 與 spectators 的 input、ready、map vote、new-session request 或 agree 都不會改變房間 state 或同意門檻。
- Local Practice 的 `New Session` 仍可立即重置本地 session。

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `room-game-loop`: Add server-authoritative room New Session consensus behavior scoped to current active players.
- `tank-game-roadmap`: Record the Phase 5 corrective behavior once this bug fix is archived.

## Impact

- Affected code:
  - Modified: src/realtime/events.ts
  - Modified: src/realtime/roomClient.ts
  - Modified: src/App.tsx
  - Modified: server/gameLoop.ts
  - Modified: server/rooms.ts
  - Modified: server/__tests__/roomGameLoop.test.ts
  - Modified: server/__tests__/variablePlayerRoomsSpectators.test.ts
  - Modified: src/realtime/__tests__/roomClient.test.ts
  - Modified: src/realtime/__tests__/events.test.ts
  - Modified: openspec/specs/room-game-loop/spec.md
  - Modified: openspec/specs/tank-game-roadmap/spec.md
  - New: none
  - Removed: none
