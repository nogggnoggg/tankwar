## Why

Phase 2 已完成本機 Express/Socket.IO 連線基礎，但遊戲權威仍在單一瀏覽器內，兩個瀏覽器客戶端尚無法加入同一房間並由伺服器同步比賽。Phase 3 需要把 1v1 房間、玩家輸入同步、伺服器權威 game loop 與 match end payload 建成可測試的即時遊戲核心，讓 Phase 4 可以可靠地持久化完成賽果。

## What Changes

- 新增房間流程：兩個瀏覽器客戶端可建立或加入同一個 room，伺服器分配 p1/p2 slot，並拒絕或等待超出容量與未滿員狀態。
- 將即時遊戲權威移到伺服器：客戶端送出序列化 PlayerInput，伺服器以固定 tick 更新 GameState，再廣播 server-controlled gameState snapshot。
- 讓 Phase 1.6 的 roundsPerMap、selectedStartingMapId、availableMapIds 與 map-cycle/map-vote 合約成為 room setup 的來源，而不是回到 superseded totalRounds 或 match-over 流程。
- 新增 match completion 合約：1v1 match 可以完成並送出 winner、loser、room、start time、end time、duration，作為 Phase 4 match-records persistence 的輸入。
- 更新瀏覽器 UI，讓兩個分頁能進入同一 room、顯示玩家 slot/room 狀態、渲染伺服器廣播的 GameState，並保留本機 Vite-only 遊戲可用性。
- 新增兩客戶端整合測試，驗證 join room、input sync、state broadcast、round/map-cycle progression、match end payload 與 disconnect cleanup。

## Non-Goals

- 不加入資料庫、match record persistence、recent matches 查詢或任何 Phase 4 storage schema。
- 不加入 Zeabur deployment、production TLS、reverse proxy、horizontal scaling、sticky sessions 或 Phase 5 線上穩定性工作。
- 不加入帳號系統、公開 lobby、matchmaking queue、觀戰者、多於兩名玩家、聊天或自訂地圖編輯器。
- 不移除現有本機單鍵盤 gameplay；未連上 realtime server 時，現有本機流程仍可使用。

## Capabilities

### New Capabilities

- `room-game-loop`: Defines Phase 3 room membership, player slot assignment, client input synchronization, server-authoritative game loop, gameState broadcast, match completion, and two-client realtime verification.

### Modified Capabilities

- `tank-game-roadmap`: Records Phase 3 completion handoff after rooms, server-authoritative gameplay, and match end payload are implemented.

## Impact

- Affected specs: room-game-loop, tank-game-roadmap
- Referenced specs: realtime-server
- Affected code:
  - New:
    - server/rooms.ts
    - server/gameLoop.ts
    - server/__tests__/roomGameLoop.test.ts
    - src/realtime/roomClient.ts
    - src/realtime/__tests__/roomClient.test.ts
  - Modified:
    - package.json
    - package-lock.json
    - server/events.ts
    - server/realtime.ts
    - server/__tests__/realtimeServer.test.ts
    - src/App.tsx
    - src/styles.css
    - src/realtime/events.ts
    - src/realtime/socketClient.ts
    - src/game/types.ts
    - src/game/defaultState.ts
    - src/game/match.ts
    - src/game/update.ts
    - openspec/specs/tank-game-roadmap/spec.md
  - Removed: none
- Dependencies: no new runtime dependency is expected beyond the existing Express, Socket.IO, React, Vite, TypeScript, and Vitest stack unless implementation reveals a narrow test utility need.
