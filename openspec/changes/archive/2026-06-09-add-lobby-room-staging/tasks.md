## 1. Realtime 合約與 Server 狀態

- [x] 1.1 實作 `Lobby Realtime Event Contracts` 與 `Player Profile And Lobby Presence` 的 shared TypeScript payload/event 型別，讓 profile、lobby state、chat、create room、staging、kick、exit、error 都有 JSON-safe contract；以 `src/realtime/__tests__/events.test.ts` 驗證事件名稱與 payload 可序列化。
- [x] 1.2 依照 `Use a single realtime session for lobby and staging` 建立 server-side lobby/staging manager，讓一個 Socket.IO session 擁有 displayName、lobby presence 與 staging membership，且 player/participant counts 不使用 `server:client-count`；以新的 server lobby tests 驗證 profile update、presence broadcast 與 socket-count separation。
- [x] 1.3 依照 `Lobby Chat` 實作正式 lobby chat，非空訊息廣播 sender displayName、client id、message、server timestamp，空訊息不廣播且連線保留；以多 client Socket.IO test 驗證 chat broadcast 與 empty message rejection。
- [x] 1.4 依照 `Treat Create Room as an explicit lobby command` 與 `Lobby Room Creation And Room List` 實作 Create Room、capacity 4/5/6 validation、hoster auto-join、room summary broadcast 與 joinable room list；以 server tests 驗證 4/5/6 成功、2/3/7 invalid-payload、room list joinedCount 更新。
- [x] 1.5 依照 `Room Staging Ready Gate` 與 `Keep 4-6 gameplay out of Phase 4` 實作 participants ready 狀態，只有滿員且全員 ready 才進入 ready-to-start，且 Phase 4 不建立 4-6 player `GameState` 或 tick timer；以 server tests 驗證未滿員不開始、全員 ready 只廣播 staging ready-to-start、沒有 gameplay `server:room-state` with `GameState`。
- [x] 1.6 依照 `Make hoster exit close the room` 與 `Room Exit Kick And Close` 實作 non-hoster Exit Room、hoster Exit Room close、hoster kick non-ready participant、ready participant kick rejection、non-hoster kick rejection、disconnect cleanup；以 server tests 驗證 kicked/closed 通知、回 lobby、room list 移除或 joinedCount 更新。

## 2. Browser Lobby 與準備頁

- [x] 2.1 實作 `Browser Lobby Client Status` 的 browser lobby client，讓前端能 connect、set display name、send chat、create room、join room、ready、leave、kick，並在 realtime unavailable 時不破壞 local-only gameplay；以 lobby client unit tests 驗證 state transitions、error handling、page exit disconnect。
- [x] 2.2 更新 React UI 呈現 lobby-first workflow，包含 name input、lobby chat、Create Room button/form、room list、room staging participants、ready buttons、hoster-only kick、Exit Room 與 room closed/kicked notifications；以 browser smoke 或 component-level test 驗證四個 client 可建立 4 人房、加入、ready、kick 未 ready 玩家、hoster exit 關房。
- [x] 2.3 保留既有 local-only play 與 diagnostic realtime socket status，讓 `server:client-count` 仍只顯示 socket count 且不驅動 lobby player count 或 room participant count；以 frontend tests 與 `npm run build` 驗證 local gameplay、lobby UI 與 shared realtime imports 可共存。

## 3. Room Game Loop 邊界與 Roadmap

- [x] 3.1 實作 `Room Game Loop Staging Boundary` 與 `Room Game Loop Handoff Verification` 的保護，確保 4/5/6 staging room 不會誤用目前 p1/p2 room game loop，既有 1v1 room game loop tests 仍只驗證 Phase 3 p1/p2 行為；以 server tests 驗證 ready-to-start staging room 沒有 tick timer 且 existing room game loop tests 仍通過。
- [x] 3.2 更新 roadmap 內容以符合 `Roadmap Owns Phase Sequencing`、`Roadmap Defines Required Current Specs By Phase` 與 `Roadmap Inserts Lobby Staging Before Multiplayer Gameplay`，讓 Phase 4 是 `add-lobby-room-staging`、Phase 5 是 `add-variable-player-rooms-spectators`、Phase 6 是 `add-match-records`、Phase 7 是 `deploy-zeabur`；以 Spectra validate 和內容 review 驗證 phase table、required specs table、handoff 文字一致。

## 4. 驗證與收尾

- [x] 4.1 完成 `Lobby Realtime Verification` 與 `Lobby Room Staging Verification` 的自動化覆蓋，執行 relevant Vitest/server test suite、`npm run build`、`spectra analyze add-lobby-room-staging --json`、`spectra validate add-lobby-room-staging`，確認無 Critical/Warning、無 question-mark mojibake pattern 或 replacement character 出現在 change artifacts 或更新後 specs。
