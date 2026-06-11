## 1. Contracts And Room Model

- [x] 1.1 建立 Room Event Contracts：在 shared realtime contracts 中加入 `client:join-room`, `server:room-joined`, `server:room-state`, `client:player-input`, `client:room-ready`, `client:map-vote`, `server:match-ended`, `server:room-error` 與對應 payload types，完成後以 `npm run typecheck` 和 focused contract import test 驗證 server/client 共用事件名稱且 payload 可序列化。
- [x] 1.2 實作 Room Membership And Setup 並落實 Keep room state on the Socket.IO server process：建立 process-local room registry、p1/p2 slot assignment、setup normalization、one-player waiting state、full-room rejection，完成後以 `server/__tests__/roomGameLoop.test.ts` 驗證 first join、second join starts match、third join room-full error、unsupported setup normalization。

## 2. Server Game Loop And Match Flow

- [x] 2.1 實作 Server-Authoritative Game Loop 並落實 Reuse local GameState update contracts from a server loop：server tick 使用既有 `PlayerInput`, `GameState`, `updateGameState` 與 match helpers 更新 room state，完成後以 deterministic tick tests 驗證同 input/delta 產生等價 GameState，且 unassigned input 不會 mutate room state。
- [x] 2.2 實作 Treat clients as input senders and render server snapshots 的 server 端 input contract：server 儲存每個 assigned player 的 latest `ClientPlayerInputPayload` sequence，完成後以兩個 Socket.IO test clients 驗證 p1 input 只影響 p1 slot，ended room 或 wrong room input 被忽略或回 `server:room-error`。
- [x] 2.3 實作 Room Round And Map-Cycle Flow 並落實 Preserve map-cycle gameplay and add a finite match completion trigger：non-final round-over 等待兩位玩家 `client:room-ready`，tied final map-cycle 進入 `map-vote` 並用既有 vote resolution 開下一個 map cycle，完成後以 integration tests 驗證 ready gating、tied map vote、round reset、mapCycle increment、score preservation。
- [x] 2.4 實作 Match Completion Event 並落實 Emit match end payload once for Phase 4 persistence：final map-cycle 有領先者時 room status 變 ended 且只 emit 一次 `server:match-ended`，完成後以 tests 驗證 winner/loser/client ids/roomId/startedAt/endedAt/durationMs/finalScores/roundsPerMap/endingMapId/mapCycle 欄位與 no persistence。
- [x] 2.5 實作 Disconnect And Room Cleanup：assigned player disconnect 時停止 active loop、broadcast abandoned 或 waiting state、empty room 釋放 registry resources，完成後以 Socket.IO disconnect tests 驗證 remaining client 收到狀態更新且 empty room 不再 broadcast ticks。

## 3. Socket.IO Server Integration

- [x] 3.1 將 room registry 與 game loop wire into `server/realtime.ts`：Phase 2 hello/welcome/client-count/test-message 保持可用，Phase 3 room events 共用同一 Socket.IO server origin，完成後以 existing `server/__tests__/realtimeServer.test.ts` 和 new room integration tests 驗證 Phase 2 事件未 regression 且 room events 可運作。
- [x] 3.2 實作 Test with real Socket.IO clients and deterministic loop control：提供 test-controlled tick advancement 或 configurable loop timing，完成後以 `server/__tests__/roomGameLoop.test.ts` 驗證兩個真實 Socket.IO clients 可 join 同 room、收到 `server:room-state`、用顯式 event/tick 驅動 combat 與 match end，避免依賴固定 sleep。

## 4. Browser Room Mode

- [x] 4.1 實作 browser `roomClient` 並落實 Browser Room Client Mode 的事件 API：client 可 join room、送 latest setup snapshot、送 assigned player keyboard input、送 ready/map-vote、接收 room state/match ended/error，完成後以 `src/realtime/__tests__/roomClient.test.ts` 驗證 emitted payload、state reducer、match ended state 和 error handling。
- [x] 4.2 更新 React UI 以支援 Browser Room Client Mode 並落實 Treat clients as input senders and render server snapshots：兩個分頁可看到相同 room id、不同 p1/p2 slot、server-controlled GameState Canvas/HUD、match ended result，完成後以 `npm run build` 與 two-tab browser smoke assertion 驗證 UI 狀態和渲染來源。
- [x] 4.3 保留 local-only fallback：未 join room、frontend-only Vite server 或 realtime unavailable 時仍使用既有 pre-match setup 和 local keyboard gameplay，完成後以 existing game tests、`npm run build`、以及 no-server manual assertion 驗證沒有 uncaught React runtime error。

## 5. Verification And Roadmap Handoff

- [x] 5.1 完成 Room Game Loop Verification 的自動化覆蓋：`npm test` 必須涵蓋 room membership、slot assignment、input-driven authoritative state changes、room state broadcast、ready transition、tied map voting、match-ended once、disconnect cleanup，完成後以 successful `npm test` exit code 驗證。
- [x] 5.2 更新 Roadmap Records Phase Handoff：`openspec/specs/tank-game-roadmap/spec.md` 的 Phase 3 row 記錄 completed delivered outcomes，Phase 4 handoff 指向 `server:match-ended` payload，完成後以 content review 和 `spectra validate --specs` 或等效 specs validation 驗證 roadmap handoff。
- [x] 5.3 執行 final verification：依序跑 `npm test`, `npm run build`, `spectra analyze add-room-server-game-loop --json`, `spectra validate add-room-server-game-loop`，完成後確認 analyze 沒有 Critical/Warning 或記錄剩餘 findings，且 validate 通過。
