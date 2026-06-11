## Why

Phase 1.6 已完成本機 setup、map catalog、starting map、map-cycle 與 map voting 契約。Phase 2 需要建立第一個本機 Node.js realtime server，讓後續房間與 server-authoritative game loop 可以基於穩定的 Socket.IO 連線與事件契約前進。

## What Changes

- 新增 Node.js + Express + Socket.IO 本機 server，讓同一個 server 可以提供 React app 與 Socket.IO endpoint。
- 新增 Socket.IO client integration，讓瀏覽器可以連線、斷線並顯示基本 realtime connection status。
- 建立初始可序列化 Socket.IO event contract，涵蓋 client hello、server welcome、connected client count、test message exchange，以及 Phase 1.6 setup snapshot 中的 `roundsPerMap`、selected starting map id、available map ids。
- 建立 server/client integration verification，至少證明兩個 browser/client 連線、斷線，以及彼此可以交換 test Socket.IO events。
- 更新 roadmap handoff，使 Phase 3 可以沿用 Phase 2 的 connection lifecycle、client identity、event naming、setup snapshot contract。

## Non-Goals

- 不實作 rooms、lobby、matchmaking、server authoritative game loop、input synchronization 或 game state broadcast；這些屬於 Phase 3。
- 不新增 persistence、match records、database 或 deployment 設定；這些屬於 Phase 4 和 Phase 5。
- 不把 Phase 1.6 的本機 gameplay 改成必須依賴 server 才能遊玩；local-only frontend behavior 仍應可被測試與建置。

## Capabilities

### New Capabilities

- `realtime-server`: Defines the local Express/Socket.IO server, client connection lifecycle, and initial realtime event contract for Phase 2.

### Modified Capabilities

- `tank-game-roadmap`: Records Phase 2 completion handoff after the local realtime server and initial Socket.IO contract are implemented.

## Impact

- Affected specs: realtime-server, tank-game-roadmap
- Affected code:
  - New:
    - server/index.ts
    - server/realtime.ts
    - server/events.ts
    - server/__tests__/realtimeServer.test.ts
    - src/realtime/socketClient.ts
    - src/realtime/events.ts
  - Modified:
    - package.json
    - package-lock.json
    - src/App.tsx
    - src/styles.css
    - openspec/specs/tank-game-roadmap/spec.md
  - Removed: none
- Dependencies: Express, Socket.IO, Socket.IO client, and Node runtime/dev tooling needed to run the local realtime server from TypeScript.
