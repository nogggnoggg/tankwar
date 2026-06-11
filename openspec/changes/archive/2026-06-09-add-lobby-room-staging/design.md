## Context

目前 Phase 3 已有同源 Socket.IO server、共享 event contracts、兩人房、server-authoritative 1v1 game loop，以及 room client。現有使用者流程仍是測試型入口：瀏覽器顯示 realtime 狀態、test message、room id input 和 Join；第一個 join 的 socket 隱性建立 room，第二個 socket 加入後立即開始 1v1。

新需求要先建立正式多人前置流程：玩家可輸入 display name，在 lobby chat，透過 Create Room 建立 4/5/6 人房，其他玩家從 room list 加入，所有人進入準備頁並 ready。因目前 GameState、PlayerId、render、collision 和 server game loop 仍固定 p1/p2，4-6 人戰鬥核心不放入本 change。

## Goals / Non-Goals

**Goals:**

- 建立 lobby-first 使用者流程：profile、presence、chat、room list、Create Room、Join Room。
- 建立 room staging 狀態：hoster、capacity、participants、ready 狀態、kick、exit、room close。
- Create Room 只允許 4、5、6 人，預設 4 人。
- 滿員且全員 ready 後，room 進入可由後續多人 gameplay phase 消費的 ready-to-start 狀態。
- 更新 roadmap，將 lobby/room staging 插入 Phase 4，4-6 人 gameplay 與 spectator 插入 Phase 5，match records 和 deployment 往後移。

**Non-Goals:**

- 不改 GameState 的 PlayerId 型別、多人 tank model、spawn、collision、score、render 或 server tick loop。
- 不把 ready-to-start room 啟動成 4-6 人 gameplay。
- 不加入正式帳號、登入、密碼或跨 server 重啟保存的身份。
- 不把 Phase 2 test message 當 lobby chat 使用。

## Decisions

### Use a single realtime session for lobby and staging

每個瀏覽器在多人流程中使用一個主要 Socket.IO session 代表一位玩家，該 session 擁有 display name、lobby membership、room staging membership 和未來 gameplay handoff。這比新增獨立 lobby socket 加既有 room socket 更穩定，因為 lobby 的玩家數、room participants 和 hoster 權限都不能依賴 diagnostic socket count。

Alternative considered: 保留 realtime status socket、room socket，再新增 lobby socket。這會讓同一位玩家在 server 端出現多個 socket 身份，kick、exit、hoster close 和 room list 人數會變得容易錯算。

### Treat Create Room as an explicit lobby command

Lobby UI 使用 Create Room button 開啟建立表單。表單送出 room name 或 server 產生的 room id、capacity、目前 setup snapshot；server 建立 room staging record，將建立者設為 hoster 並自動加入準備頁。一般玩家不再透過輸入任意 room id 來隱性建立 room。

Alternative considered: 保留輸入 room id 並 join 時自動建立。這對測試方便，但與 lobby room list、hoster 管理、capacity validation 和正式使用者流程衝突。

### Keep 4-6 gameplay out of Phase 4

Phase 4 的 ready gate 只產生 ready-to-start staging state。Phase 5 再將 ready-to-start room 轉換成 4-6 人 game loop、多人 player ids、spectators 和晚加入觀戰。這讓 lobby/staging 合約可先穩定，避免同時修改 UI、Socket.IO 合約、room lifecycle 和遊戲核心。

Alternative considered: 一次完成 lobby 加 4-6 人遊戲。這會同時觸碰太多核心模組，且目前 p1/p2 型別和地圖 spawn 都不支援 4-6 人。

### Make hoster exit close the room

Room hoster 按 Exit Room 時，server 關閉 room，通知所有房內玩家回 lobby，並從 lobby room list 移除該 room。非 hoster exit 只移除該 participant、清除 ready 狀態並通知剩餘玩家。Hoster 可 kick 未 ready 玩家；ready 玩家不能被 kick。

Alternative considered: hoster 離開時轉移 hoster。這能保留房間，但需要定義轉移排序和權限 handoff；目前使用者指定 hoster 離開就關閉房間。

## Implementation Contract

Behavior:

- 玩家連線後可以設定 display name；空白名稱由 server 正規化成穩定的短預設名稱，非空白名稱會 trim 並限制長度。
- Lobby 顯示在線玩家、chat messages、可加入 room list 和 Create Room button。
- Create Room 支援 capacity 4、5、6；不支援的 capacity 會回傳 invalid-payload 錯誤，不建立 room。
- 建立者自動成為 hoster 並進入準備頁；room list 顯示該 room 的 hoster display name、capacity、joined count 和 staging status。
- Join Room 只能加入存在且未關閉、未滿員的 staging room；成功後進入該 room 準備頁。
- Ready 是每位 participant 的 staging 狀態；未滿員或有任一 participant 未 ready 時，room 不會進入 ready-to-start。
- 滿員且全員 ready 後，server 將 room staging status 設為 ready-to-start 並廣播。Phase 4 不啟動 gameplay tick。
- Hoster kick 未 ready participant 時，被 kick 玩家收到通知並回 lobby；房間空位重新出現在 room list。
- 非 hoster exit 時，room 保留；hoster exit 時，room closed 事件發給所有房內玩家，所有玩家回 lobby。

Interface / data shape:

- 新增 player profile payload，至少包含 displayName。
- 新增 lobby state payload，包含 players、rooms、recent chat messages。
- 新增 room summary payload，包含 roomId、roomName、hostClientId、hostDisplayName、capacity、joinedCount、status。
- 新增 room staging payload，包含 roomId、capacity、hostClientId、participants、readyClientIds、status。
- 新增 client events：set-player-profile、send-lobby-chat、create-room、join-lobby-room、leave-room、room-ready、kick-room-player。
- 新增 server events：lobby-state、lobby-chat-message、room-staging-state、room-closed、room-kicked、lobby-error。
- Existing server:client-count remains diagnostic socket count only and MUST NOT drive lobby player count or room participant count.

Failure modes:

- Empty or unsupported create room payload returns invalid-payload and leaves lobby state unchanged.
- Joining missing, closed, or full room returns a specific lobby-error and leaves the player in lobby.
- Non-hoster kick request returns not-room-hoster and does not remove the target.
- Kick target that is already ready returns invalid-room-state and does not remove the target.
- Disconnect follows the same semantics as exit: non-hoster disconnect leaves the room; hoster disconnect closes the room.

Acceptance criteria:

- Automated Socket.IO tests cover profile update, lobby chat broadcast, create room capacity validation, room list updates, join room, ready gate, hoster kick, non-hoster exit, hoster exit room close, and disconnect cleanup.
- Browser-facing tests or smoke checks verify the lobby UI can set name, create a 4-person room, show the room in the list, join from another client, ready participants, kick a non-ready participant, and close the room when hoster exits.
- Spectra analyze and validate pass for add-lobby-room-staging.

Scope boundaries:

- In scope: realtime event contracts, in-memory server lobby/staging manager, browser lobby/staging UI, tests, roadmap/spec updates.
- Out of scope: persistent identity, database storage, 4-6 player GameState, spectator rendering, match records, deployment.

## Risks / Trade-offs

- [Risk] Refactoring from separate status and room sockets to one player session can touch more frontend state than expected. Mitigation: keep socket-count diagnostic separate and make lobby/staging state the authoritative user-facing session state.
- [Risk] Phase 4 ready-to-start without gameplay could feel incomplete. Mitigation: roadmap and UI copy must treat it as a staging milestone for Phase 5, not as a playable multiplayer completion.
- [Risk] Hoster close-on-exit can surprise participants. Mitigation: broadcast a room closed notification and return all affected clients to lobby immediately.
- [Risk] 4/5/6 capacity cannot map to current p1/p2 PlayerId. Mitigation: do not create gameplay state from ready-to-start until Phase 5 changes the game model.
