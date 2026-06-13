## Context

TankWar 目前是 React/Vite frontend 加上 Node.js Express + Socket.IO realtime server。`npm run build` 會型別檢查並產出 `dist` frontend assets，`npm run serve:realtime` 以 `tsx server/index.ts` 啟動本機 server。server 已提供 same-origin Socket.IO、`/health`、lobby/staging/gameplay、map package catalog、以及 `MATCH_RECORDS_FILE` 覆寫的 JSON match record store。

Zeabur 的 Node.js runtime 會注入 `PORT`，公開服務需要 process bind 到可對外路由的 host；Zeabur volumes 可掛載資料目錄來保存重啟後仍需存在的檔案。Phase 7 不改變 gameplay 規則，它要把既有 MVP 可靠地建置、啟動、公開、保存最近戰績，並留下可重跑的線上驗證流程。

## Goals / Non-Goals

**Goals:**

- 讓 Zeabur 以 production Node command 啟動已建置的 TankWar server，而不是依賴開發用 TypeScript runner。
- 保留本機測試預設行為，同時支援部署環境以 `HOST=0.0.0.0` 和 Zeabur 注入的 `PORT` 對外服務。
- 將 deployed match records 寫入 Zeabur persistent volume，例如 `MATCH_RECORDS_FILE=/data/match-records.json`，使服務重啟後 recent results 仍可讀取。
- 提供 Zeabur build/start 設定、部署操作文件、以及可重跑的 smoke verification，覆蓋 HTTP、Socket.IO、match-record reads 與多人流程人工驗證。
- 更新 roadmap，使 Phase 7 完成後成為 post-MVP work 的 handoff。

**Non-Goals:**

- 不加入資料庫、帳號登入、跨 instance shared room state、Redis adapter、水平擴展、CDN、TLS/custom domain 自動化或付費資源選型。
- 不變更 lobby、room gameplay、map voting、spectator、pending-player、New Session consensus、match-ended ranking 或 recent match record payload contract。
- 不把 deployment smoke script 當成完整 gameplay simulator；完整 lobby/staging/gameplay validation 仍由 served browser check 驗證。

## Decisions

### Use Built Server Output For Zeabur Runtime

Production runtime 以 `node dist-server/index.js` 啟動 server。Implementation 會新增 server bundle build step，將 `server/index.ts` 和其本機 imports 打包成 Node ESM output，並讓 `npm run build` 同時產出 frontend `dist` 與 server `dist-server`。

Rationale: Zeabur 文件建議 production runtime 使用一般 `node` command；以打包後 JavaScript 啟動可避免 production 依賴 `tsx`、TypeScript source resolution、或 dev-only runtime tooling。

Alternative considered: 直接把 `tsx` 移到 production dependency 並用現有 `serve:realtime` 啟動。這較少改動，但 production runtime 仍依賴開發 runner，且不清楚 build output 是否已驗證。

### Keep Local Defaults While Allowing Deployment Host Binding

`createRealtimeServer().listen()` 的 explicit `host` option 仍保留最高優先權。本機預設維持 loopback host；當沒有 explicit option 且 `HOST` 有值時，server 使用 `process.env.HOST`。Zeabur 部署文件與 service variables 會設定 `HOST=0.0.0.0`，`PORT` 由 Zeabur 注入。

Rationale: 本機 tests 和開發 URL 不需要改成 `0.0.0.0`，但部署環境必須能 bind 到 container 外部可連入的 interface。

Alternative considered: 將 server 預設 host 直接改為 `0.0.0.0`。這會簡化部署，但會改變本機預設 URL 和測試輸出，不必要地擴大行為差異。

### Store Match Records On A Mounted Persistent Volume

Deployment contract 要求 Zeabur service 掛載 `/data` volume，並設定 `MATCH_RECORDS_FILE=/data/match-records.json`。既有 `FileMatchRecordRepository` 繼續負責 missing-file initialization、schema validation、duplicate suppression、retention trimming 與 corrupt-file loud failure。

Rationale: Phase 6 已定義 file-backed match records；Phase 7 的責任是把該 file path 指向 persistent storage，而不是導入外部 database。

Alternative considered: 改用 database service 保存 match records。這會提高 durability 和多 instance 能力，但超出 MVP deployment 範圍，也會改變 Phase 6 的 storage implementation boundary。

### Add Zeabur Smoke Verification Script And Browser Checklist

新增 `scripts/zeabur-smoke.mjs`，以公開 base URL 驗證 root HTML、`/health` JSON、兩個 Socket.IO clients 的 connect/welcome/client-count flow、以及 `client:match-records-request` 到 `server:match-records-state` 的 recent read path。部署文件再要求人工 browser validation：建立 lobby room、至少兩名玩家 ready 進入 gameplay、完成一場 match、回 lobby 看 recent results、關閉或離開 client 後確認 room cleanup。

Rationale: script 可快速擋下公開服務、WebSocket routing、basic realtime contract、match-record reads 失效；browser checklist 覆蓋只有 UI 互動才能可靠確認的 staging/gameplay flow。

Alternative considered: 只靠人工 browser validation。這容易漏掉 health endpoint、Socket.IO transport 和 match-record event regression，且無法在部署後快速重跑。

## Implementation Contract

**Behavior:** A deployed Zeabur service serves the built TankWar app over its public HTTP domain, accepts same-origin Socket.IO connections, reports `/health` with JSON including `ok: true`, supports lobby/staging/multiplayer gameplay through the existing realtime contracts, and keeps recent match records after service restart when the configured Zeabur volume remains mounted.

**Interfaces and configuration:**

- `package.json` exposes `build`, `build:server`, `start`, and the existing local development/test commands. `start` runs the production server output with Node.
- `zbpack.json` sets Zeabur build command to `npm run build` and start command to `npm run start`.
- `server/realtime.ts` listens on explicit `host` option first, then `process.env.HOST`, then the existing local fallback; port continues to use explicit `port` option first, then `process.env.PORT`, then `3000`.
- Zeabur service variables are `HOST=0.0.0.0` and `MATCH_RECORDS_FILE=/data/match-records.json`; Zeabur supplies `PORT`.
- Zeabur volume mount directory is `/data`.
- `scripts/zeabur-smoke.mjs` accepts a public base URL argument or environment variable and exits non-zero when any HTTP, Socket.IO, or match-record-read check fails.

**Failure modes:**

- Missing frontend `dist/index.html` still returns the existing clear 503 text instead of serving a blank page.
- Invalid or corrupt match-record file still fails loudly through the existing repository error behavior; deployment documentation tells the operator to inspect or replace the mounted file instead of silently erasing it.
- Smoke script failures include the failing check name and public URL being tested, without requiring source line numbers to diagnose.

**Acceptance criteria:**

- `npm test` verifies host environment fallback, health response, and existing realtime/match-record behavior.
- `npm run build` emits frontend and server production output and validates TypeScript.
- `npm start` serves the built app locally after build.
- Zeabur deployment uses the configured build/start commands and passes `/health`.
- `node scripts/zeabur-smoke.mjs <public-url>` passes against the deployed service.
- Browser validation confirms lobby, staging, multiplayer gameplay, recent match record reads, and disconnect/leave cleanup on the public Zeabur URL.
- `spectra validate deploy-zeabur` passes before archive.

**Scope boundaries:** Apply work is limited to production build/start configuration, environment-driven host binding, Zeabur deployment docs, smoke verification, and roadmap/spec updates. Runtime game rules, match record schema, map package schema, lobby UX, and Socket.IO event names stay compatible with current specs.

## Risks / Trade-offs

- [Risk] Zeabur volume deployments use recreate strategy and can have brief downtime during restart. → Mitigation: document this as an MVP trade-off and keep single-instance file storage until post-MVP scaling work.
- [Risk] A single JSON file is not safe for multiple app instances writing concurrently. → Mitigation: deployment docs state the MVP service runs as one instance; multi-instance deployment requires a future database or shared storage design.
- [Risk] Smoke script cannot prove a full match without becoming a brittle gameplay bot. → Mitigation: combine script checks with an explicit browser checklist for lobby/staging/gameplay and recent records.
- [Risk] Production bundle can accidentally omit runtime assets or static `dist`. → Mitigation: build output is verified by `npm start`, `/health`, root HTML request, and deployed smoke checks.

## Migration Plan

1. Implement production build/start scripts, host env fallback, Zeabur config, docs, smoke script, tests, and roadmap delta.
2. Run local verification: `npm test`, `npm run build`, `npm start`, and local smoke against the started server.
3. Deploy the Git-backed service to Zeabur with `HOST=0.0.0.0`, `MATCH_RECORDS_FILE=/data/match-records.json`, and `/data` volume mounted before trusting match persistence.
4. Run deployed smoke script and public browser validation.
5. If deployment fails, roll back to the previous Zeabur deployment or unset the public domain while keeping the local MVP unchanged.

## Open Questions

No unresolved implementation questions. Custom domain, database-backed records, and multi-instance Socket.IO scaling are intentionally deferred.
