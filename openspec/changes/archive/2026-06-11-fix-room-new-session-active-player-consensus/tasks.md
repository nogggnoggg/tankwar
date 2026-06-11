## 1. Test-First Coverage

- [x] 1.1 [P] 為 Room Event Contracts 新增 shared event contract 測試，驗證 `REALTIME_EVENTS.CLIENT_NEW_SESSION_REQUEST`、`REALTIME_EVENTS.CLIENT_NEW_SESSION_AGREE`、`ClientNewSessionRequestPayload`、`ClientNewSessionAgreePayload`、`RoomNewSessionRequestSnapshot`、以及 `ServerRoomStatePayload.newSessionRequest` 的資料形狀；完成條件是 `npm test -- src/realtime/__tests__/events.test.ts` 在 implementation 後通過。
- [x] 1.2 [P] 為 Room New Session Active-Player Consensus 新增 server integration 測試，覆蓋 p1 request 不重置、p2 agree 後同一 room restart、三個 active players 全員 agree 才 restart、pending player/spectator 無法影響 consensus；完成條件是 `npm test -- server/__tests__/variablePlayerRoomsSpectators.test.ts` 通過。
- [x] 1.3 [P] 為 RoomClient 新增 client wrapper 測試，驗證 `requestNewSession()` 與 `agreeNewSession()` 只在 joined player state 發送事件，pending-player、spectator、ended、disconnected state 都 no-op；完成條件是 `npm test -- src/realtime/__tests__/roomClient.test.ts` 通過。

## 2. Shared Contract And Server State

- [x] 2.1 實作 Use Room Event Contract For New Session Consensus：在 shared realtime contract 中加入 `client:new-session-request`、`client:new-session-agree`、對應 payload types、client/server event typings，並讓所有 room code 只使用 shared constants；完成條件是 task 1.1 的 contract 測試通過。
- [x] 2.2 實作 Expose Consensus State Through Room State：server room state payload 永遠包含 `newSessionRequest`，沒有 request 時為 `null`，有 request 時包含 requester、required active player ids、agreed active player ids、request time；完成條件是 task 1.2 的 server 測試能觀察正確 snapshot。
- [x] 2.3 實作 Track Consensus Against Request-Time Active Players：RoomManager 接收 request 時 snapshot 當下 active player ids，requester 自動 agree，pending player/spectator/unknown room 嘗試 request 或 agree 不改變 room state 並回 room error；完成條件是 task 1.2 的 non-authoritative role 測試通過。
- [x] 2.4 實作 Reset Existing Room GameState Only After Consensus Completes：只有 required active players 全部 agree 後才在同一 room restart session，清除 ready/map-vote/input/match-ended/newSessionRequest，並沿用既有 pending promotion order 將 pending reservations 併入新 active roster；完成條件是 task 1.2 的 restart 與 pending promotion 測試通過。

## 3. Room Client And Browser UX

- [x] 3.1 實作 RoomClient new-session API：`RoomClient` 對外提供 `requestNewSession()` 和 `agreeNewSession()`，事件 emission 與 no-op 條件符合 design contract；完成條件是 task 1.3 的 client wrapper 測試通過。
- [x] 3.2 實作 Keep Local Practice Reset Separate From Room Mode：Local Practice 的 `New Session` 仍立即 local reset；room mode 的 `New Session` 不呼叫 local reset、不離開 room、不斷開 room socket，改依 `newSessionRequest` 狀態顯示 Request 或 Agree action；完成條件是 served browser smoke 中 p1 request 後仍停留在同一 room 且 p2 可看到 Agree action。
- [x] 3.3 調整 room mode overlay 顯示 consensus state：UI 顯示 requester、required/agreed active players、目前使用者是否已同意，且 pending-player/spectator 不看到可推進 consensus 的 action；完成條件是 desktop 與 narrow viewport browser smoke 確認 roster、pending list、spectator list、canvas、New Session consensus UI 不互相重疊。

## 4. Specs And Verification

- [x] 4.1 確認 Roadmap Records Active-Player New Session Consensus Correction 與 implementation 行為一致：roadmap delta 說明 active-player-only threshold、pending/spectator exclusion、Local Practice local reset，且 `spectra analyze fix-room-new-session-active-player-consensus --json` 沒有 Critical 或 Warning。
- [x] 4.2 執行完整自動驗證，確認 shared contracts、server consensus、client wrapper、現有 room gameplay 沒有 regression；完成條件是 `npm test` 與 `npm run build` 通過。
- [x] 4.3 執行 served browser smoke：啟動 realtime server，兩個 active players 進入 room，p1 按 `New Session` 後不離房且不單獨 reset，p2 按 Agree 後兩邊同步看到同一 restarted room state；完成條件是保存 desktop 與 narrow viewport 截圖並記錄驗證結果。
- [x] 4.4 執行 Spectra 收尾驗證，確認 proposal/design/specs/tasks 互相一致且可 apply；完成條件是 `spectra validate fix-room-new-session-active-player-consensus` 通過。
