## 1. Dependencies And Shared Contracts

- [x] 1.1 建立 Phase 2 realtime dependencies 與 scripts：完成後 `package.json` 提供 `serve:realtime` 或等價 command 可啟動 Node.js realtime server，並安裝 Express、Socket.IO、Socket.IO client、TypeScript server runtime/test 所需套件；用 `npm install` resulting lockfile、`npm run build`、以及 package script content review 驗證 dependency contract。
- [x] 1.2 實作 Requirement: Realtime Event Contracts 與 Define shared serializable realtime event contracts：完成後 server and client 共用 `client:hello`、`server:welcome`、`server:client-count`、`client:test-message`、`server:test-message` event constants and payload types，且 `ClientSetupSnapshot` 包含 `roundsPerMap`、`selectedStartingMapId`、`availableMapIds`；用 TypeScript build and focused event type imports 驗證沒有 duplicated ad hoc event strings。

## 2. Realtime Server

- [x] 2.1 實作 Requirement: Local Realtime Server 與 Use same-origin Express server for app and Socket.IO：完成後 local server command 可在 free local port 啟動、印出 listening URL 或 port、從 built `dist` serve React app、並在同 origin 提供 Socket.IO endpoint；用 server integration test 和 `npm run build` 後的 local HTTP smoke 驗證。
- [x] 2.2 實作 connection lifecycle and setup snapshot：完成後 client connect 會得到 Socket.IO client id，server 會處理 `client:hello` setup snapshot、回傳 `server:welcome`、並在 connect/disconnect broadcast `server:client-count`；用兩個 Socket.IO client 的 Vitest integration test 驗證 welcome payload、client count updates、disconnect update。
- [x] 2.3 實作 Requirement: Realtime Test Message Exchange 與 Limit Phase 2 events to connection proof and setup snapshot：完成後 non-empty `client:test-message` 會 broadcast `server:test-message`，payload 包含 sender client id、message、sentAt、receivedAt，empty message 不會 broadcast 且 clients 保持 connected；用 Vitest integration test 驗證 non-empty and empty message cases，並確認沒有 rooms/gameplay state/input sync events。

## 3. Browser Client Integration

- [x] 3.1 實作 Requirement: Browser Realtime Client Status 與 Keep Vite local development independent from realtime server：完成後 React app served by realtime server 會顯示 connected status and client count，frontend-only Vite server 無 Socket.IO 時會顯示 disconnected/unavailable 且 pre-match setup and local gameplay 不被阻擋；用 browser manual assertion and `npm run build` 驗證。
- [x] 3.2 將 setup snapshot 接到 current local setup choices：完成後使用者更改 `roundsPerMap` 或 selected starting map 後，下一次 `client:hello` 會帶 current `roundsPerMap`、`selectedStartingMapId`、`availableMapIds`；用 client module test or browser/server log assertion 驗證 setup snapshot follows current local setup choices。

## 4. Verification

- [x] 4.1 完成 Requirement: Realtime Verification 與 Test the server through real Socket.IO clients：完成後 `npm test` 啟動 realtime server on ephemeral port，至少兩個 Socket.IO clients connect、receive welcome、exchange test message、disconnect cleanly；用 successful `npm test` exit code 驗證。
- [x] 4.2 完成 browser two-tab smoke verification：完成後 `npm run build` 後用 realtime server 開啟兩個 browser tabs，兩個 tabs 都顯示 connected realtime status，client count reaches at least 2，且一個 tab 發出的 test message 透過 realtime event path 可見；用 browser manual assertion 記錄驗證結果。

## 5. Roadmap And Spectra Verification

- [x] 5.1 更新 Requirement: Roadmap Records Phase Handoff、Requirement: Proposals Reference Current Specs、Requirement: Domain Specs Are Added Incrementally：完成後 `openspec/specs/tank-game-roadmap/spec.md` 將 Phase 2 標成 completed，Delivered 記錄 local Express server、Socket.IO endpoint、shared event contract、browser realtime status、two-client verification，Phase 3 handoff 指向 `realtime-server` spec；用 content review and `spectra validate --specs` 驗證 roadmap handoff。
- [x] 5.2 完成 final verification：執行 `npm test`、`npm run build`、`spectra analyze add-node-socket-server --json`、`spectra validate add-node-socket-server`；完成標準是 tests/build pass、analyze has 0 Critical/Warning findings、validate pass。
