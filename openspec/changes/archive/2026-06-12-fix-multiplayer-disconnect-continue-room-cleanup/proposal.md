## Problem

三人以上的多人遊戲中，只要任一 active player 關閉網頁或按 Lobby 離開，剩餘玩家的房間狀態會卡住，甚至無法透過 Lobby 動作回到大廳。另一個可見問題是所有人都離開或關閉後，該遊戲房仍可能留在 Lobby room list。

## Root Cause

目前 room game loop 將 active player 離開視為 abandon 條件，這符合二人局的最低人數情境，但不符合三至六人局仍有至少兩名 active players 可繼續遊戲的規則。Lobby room record 也沒有跟 gameplay room 的 active/pending/spectator occupancy 與 empty cleanup 完整同步，導致已無可用成員的 playing room 仍被列出。

## Proposed Solution

- 將 active player leave/disconnect cleanup 改成依剩餘 active player 數量決定結果：剩餘至少 2 名 active players 時繼續同一場遊戲；剩餘少於 2 名 active players 時才 abandoned 或清理。
- Active player 離開時釋放該 player slot、清除該玩家輸入與 New Session/ready/map vote 等需要重新計算的房間協議狀態，並讓剩餘 active players 成為後續 ready、map vote、New Session、match result 的權威參與者集合。
- Pending player 與 spectator 離開仍只移除自己的 reservation 或 spectator record，不影響 active gameplay。
- Gameplay room 變成 empty 時，同步清理對應 lobby room record，讓 Lobby 不再顯示已無 active/pending/spectator 的房間。
- 前端在收到續玩的 room state、離開回 Lobby、或房間被清理時，必須清掉離開者的 stale room-mode state，讓 Lobby 按鈕保持可用且畫面回到完整 Lobby。

## Success Criteria

- 3 人局中 1 名 active player 關閉網頁後，剩餘 2 名 active players 繼續收到 playing room state，能移動、射擊、完成 round transition，且可按 Lobby 回大廳。
- 4、5、6 人局中任一 active player 離開後，只要剩餘 active players 至少 2 名，房間不進入 abandoned，且後續 ready、map vote、New Session、match result 不等待已離開玩家。
- 2 人局中任一 active player 離開後，房間不能繼續作為有效對戰；剩餘玩家收到 ended/abandoned 或 room cleanup 狀態並能回 Lobby。
- 所有 active players、pending players、spectators 都離開或 disconnect 後，Lobby room list 不再顯示該房間。
- npm test 與 npm run build 通過，並新增覆蓋 3-6 人 active player disconnect/leave continuation 與 empty lobby room cleanup 的測試。

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `room-game-loop`: 修正 active player leave/disconnect lifecycle，讓多人房間在剩餘至少兩名 active players 時繼續遊戲，並在不足人數或 empty 時結束或清理。
- `lobby-room-staging`: 修正 Lobby room list 與 gameplay room occupancy/cleanup 的同步規則，確保 empty gameplay rooms 不再顯示。
- `variable-player-rooms-spectators`: 修正 Phase 5 多人 gameplay 的 active roster、round transition、map vote、New Session、match result 參與者語意，排除已離開 active players。
- `tank-game-roadmap`: 記錄這個 Phase 5 corrective bug fix，讓後續 Phase 6/7 讀到正確的多人離線續玩與 empty room cleanup 行為。

## Impact

- Affected code:
  - Modified: server/rooms.ts
  - Modified: server/lobby.ts
  - Modified: src/App.tsx
  - Modified: src/realtime/lobbyClient.ts
  - Modified: src/realtime/roomClient.ts
  - Modified: src/realtime/events.ts
  - Modified: server/__tests__/variablePlayerRoomsSpectators.test.ts
  - Modified: server/__tests__/lobbyStaging.test.ts
  - Modified: src/realtime/__tests__/lobbyClient.test.ts
  - Modified: src/realtime/__tests__/roomClient.test.ts
  - New: none
  - Removed: none
