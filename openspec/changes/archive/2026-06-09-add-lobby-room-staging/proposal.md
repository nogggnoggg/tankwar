## Why

目前多人入口仍是測試型流程：玩家手動輸入 room id，第一位加入者隱性建立 room，第二位加入後立即開始 1v1。接下來要支援玩家自訂名稱、lobby chat、可瀏覽與建立房間、準備頁、hoster 管理，以及後續 4-6 人玩法，因此需要先建立正式的大廳與房間準備流程。

## What Changes

- 新增 lobby-first realtime 流程：玩家先設定 display name，再進入 lobby。
- 新增 lobby chat，讓在 lobby 的玩家可以互相傳送與接收聊天訊息。
- 新增顯式 Create Room 動作，取代目前靠輸入 room id 並 join 時隱性建立房間的使用者流程。
- Create Room 可設定 4、5、6 人遊玩人數，預設 4 人；建立者成為 room hoster 並自動進入準備頁。
- Lobby 顯示可加入 room list，包含 room 名稱或 id、hoster 名稱、目標遊玩人數、目前人數與狀態。
- Room 準備頁顯示房內玩家、ready 狀態、hoster、目標遊玩人數；必須滿員且全員 ready 才能開始。
- Hoster 可 kick 未 ready 玩家；被 kick 的玩家收到通知並回到 lobby，房間空位重新開放。
- 每位玩家都有 Exit Room；非 hoster 離開時房間保留並通知其他房內玩家，hoster 離開時整個 room 關閉且所有房內玩家回 lobby。
- 調整 roadmap：將 lobby/room staging 設為新的 Phase 4，將 4-6 人戰鬥與觀戰設為 Phase 5，原 match records 與 deployment 往後移。

## Non-Goals

- 不在此 change 實作 4-6 人遊戲核心、多人 tank spawn、多人碰撞、多人計分或被打中後觀戰。
- 不在此 change 實作 match result persistence。
- 不在此 change 實作正式帳號、登入、密碼、跨重啟保存的玩家身份，display name 僅作為 realtime session 資料。
- 不在此 change 保留目前測試型 client:test-message 當正式 chat；lobby chat 應使用新的明確事件合約。

## Capabilities

### New Capabilities

- lobby-room-staging: 定義玩家 display name、lobby presence、lobby chat、create room、room list、準備頁、ready、kick、exit 與 room close 行為。

### Modified Capabilities

- tank-game-roadmap: 重新排列 Phase 4 之後的 proposal 順序與 handoff。
- realtime-server: 擴充 shared realtime event contracts，支援 lobby/profile/chat/room staging 事件，並保持 socket count 僅為 diagnostic socket-count。
- room-game-loop: 調整 room gameplay 的進入條件，從第二位玩家加入即開始改為由 room staging 滿員且全員 ready 後啟動。

## Impact

- Affected specs: lobby-room-staging, tank-game-roadmap, realtime-server, room-game-loop
- Affected code:
  - New: server/lobby.ts, src/realtime/lobbyClient.ts
  - Modified: src/realtime/events.ts, server/realtime.ts, server/rooms.ts, server/gameLoop.ts, src/realtime/roomClient.ts, src/App.tsx, openspec/specs/tank-game-roadmap/spec.md, openspec/specs/realtime-server/spec.md, openspec/specs/room-game-loop/spec.md
  - Removed: none
