## 1. 失敗測試先行

- [x] [P] 1.1 為 `Disconnect And Room Cleanup` 與 `Gameplay Room Leave Cleanup` 新增 server 測試，證明 3-player active disconnect/leave 會繼續 playing、2-player active disconnect/leave 會進入 non-playable fallback、重複 cleanup 不會產生 duplicate room state；以 `npm test -- server/__tests__/variablePlayerRoomsSpectators.test.ts` 驗證。
- [x] [P] 1.2 為 `Lobby Room Creation And Room List` 新增 lobby server 測試，證明 active player 離開後 joined count 由 current active roster 加 pending reservations 計算，且 empty gameplay room 會從 server:lobby-state rooms 移除；以 `npm test -- server/__tests__/lobbyStaging.test.ts` 驗證。
- [x] [P] 1.3 為 `Visible Lobby Return From Gameplay Room` 新增 frontend realtime client 測試，證明離開者清除 stale room-mode state、剩餘玩家收到 continued playing state 時 Lobby action 仍可用、terminal state 不會卡住畫面；以 `npm test -- src/realtime/__tests__/lobbyClient.test.ts src/realtime/__tests__/roomClient.test.ts` 驗證。

## 2. Room lifecycle 實作

- [x] 2.1 實作 `Continue gameplay when active roster remains playable`：active player leave/disconnect 後釋放 socket-owned slot、移除 departed tank/input、保留至少兩名 active players 時繼續 room loop；以 1.1 的 3-player continuation 測試驗證。
- [x] 2.2 實作 `Recalculate room thresholds from current active roster`，讓 round-over ready、map-vote voters、New Session consensus、`Multi-Player Round Flow And Match Result` 都排除 departed active players；以新增的 ready/map-vote/match-ended 測試驗證 departed players 不再被等待且不出現在 finalScores/participants。
- [x] 2.3 實作 `End or abandon only when fewer than two active players remain`，讓 2-player 或剩餘 active players 少於 2 的房間停止 tick 並對剩餘 client 廣播 non-playable state；以 1.1 的 two-player fallback 測試驗證。
- [x] 2.4 實作 `Keep leave and disconnect cleanup idempotent`，讓 client:leave-room 與 Socket.IO disconnect 共用 role-based cleanup，重複處理同一 client 時不移除其他玩家、不重複 broadcast、不復活 stale room；以 duplicate leave/disconnect 測試驗證。

## 3. Lobby 與前端同步

- [x] 3.1 實作 `Synchronize gameplay occupancy into the lobby room list`，讓 room manager 在 active/pending/spectator cleanup 與 empty room cleanup 後同步 lobby room record，empty gameplay room 從 Lobby room list 消失；以 1.2 的 lobby state 測試驗證。
- [x] 3.2 更新 shared realtime event types 與 frontend room/lobby state handling，讓 continued playing、abandoned/non-playable、room removal 都不留下 stale `roomId`、`roomState`、pending-player、spectator、match-ended 控制；以 1.3 client 測試與 `npm run build` 驗證。

## 4. 規格與整體驗證

- [x] 4.1 確認 `Roadmap Records Multiplayer Disconnect Continuation Correction` delta spec 會在 archive 時把 Phase 5 handoff 更新成 multiplayer disconnect continuation、current active roster thresholds、empty lobby room cleanup；以 `spectra validate fix-multiplayer-disconnect-continue-room-cleanup` 驗證 artifact 一致性。
- [x] 4.2 執行完整驗證，確認所有新增與既有 multiplayer/lobby/frontend 行為通過；以 `npm test`、`npm run build`、`spectra analyze fix-multiplayer-disconnect-continue-room-cleanup --json` 無 Critical/Warning 驗證。
