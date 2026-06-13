## Why

TankWar 已完成本機多人 MVP、地圖套件、以及最近戰績持久化，但目前還缺少可重複部署到 Zeabur 的 production 啟動方式與線上驗證標準。Phase 7 需要把既有 Express + Socket.IO 服務放上公開網路，並確保 `MATCH_RECORDS_FILE` 指向持久化儲存，避免重啟後遺失最近戰績。

## What Changes

- 新增 Zeabur 部署能力，定義 build、start、公開連線、健康檢查、持久化資料路徑與線上 smoke validation 的要求。
- 調整 Node production 啟動路徑，讓 Zeabur 使用已建置的 client/server 輸出，而不是以開發用 TypeScript runner 啟動服務。
- 設定 Zeabur build/start 命令，並要求部署環境將 `HOST` 設為 `0.0.0.0`、將 `MATCH_RECORDS_FILE` 指向已掛載的持久化目錄。
- 加入部署操作文件與 smoke 驗證入口，覆蓋公開首頁、`/health`、Socket.IO 連線、lobby/staging/gameplay、recent match records、以及斷線清理檢查。
- 更新 roadmap，讓 Phase 7 在完成後記錄為已交付，並把 MVP 線上化作為 post-MVP 增強前的 handoff。

## Capabilities

### New Capabilities

- deployment: Covers Zeabur build/start configuration, runtime environment, persistent match-record storage, public health checks, and online validation for the TankWar MVP.

### Modified Capabilities

- tank-game-roadmap: Record Phase 7 deployment completion, delivered online MVP behavior, and post-MVP handoff after deployment is implemented and validated.

## Impact

- Affected specs: deployment, tank-game-roadmap
- Affected code:
  - New: zbpack.json, docs/deployment/zeabur.md, scripts/zeabur-smoke.mjs, openspec/specs/deployment/spec.md
  - Modified: package.json, package-lock.json, tsconfig.server.json, server/realtime.ts, server/__tests__/realtimeServer.test.ts, openspec/specs/tank-game-roadmap/spec.md
  - Removed: none
