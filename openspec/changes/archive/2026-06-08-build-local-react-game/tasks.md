## 1. 前端殼層與資料契約

- [x] 1.1 依「使用 Vite React TypeScript 作為本地前端殼層」交付 Local Browser Game Shell：建立 package.json、package-lock.json、index.html、vite.config.ts、tsconfig.json、tsconfig.node.json、src/main.tsx、src/App.tsx 與 src/styles.css，讓 npm run dev 可開啟不依賴 backend 的本地 TankWar 畫面，並更新 .gitignore 排除 node_modules、dist、coverage；以 npm run build 和 .gitignore 內容 review 驗證。
- [x] 1.2 依「將 PlayerInput 和 GameState 設為序列化契約」交付 Stable Local Game Contracts：在 src/game/types.ts 與 src/game/constants.ts 匯出 PlayerId、Vector2、PlayerInput、TankState、ProjectileState、ObstacleState、GameStatus、GameState 以及固定 arena、spawn、score limit、speed、reload 常數，且 contract 只含 primitive、array、plain object 值；以 npm run build 驗證型別匯出與序列化資料形狀無編譯錯誤。

## 2. 本地遊戲模組與規則

- [x] 2.1 依「將 update collision render 拆成可測模組」交付 Separated Local Game Modules：建立 src/game/defaultState.ts、src/game/input.ts、src/game/update.ts、src/game/collision.ts、src/game/render.ts，讓 createInitialGameState、input sampling、updateGameState、collision helpers、renderGame 各自有明確責任，且 updateGameState 不讀 DOM、Canvas、React state、random number 或 wall-clock time；以 npm run build 和 deterministic update unit test 驗證。
- [x] 2.2 交付 Local Keyboard Controls：input module 將 W/S/A/D/Space 映射到玩家一、ArrowUp/ArrowDown/ArrowLeft/ArrowRight/Enter 映射到玩家二，released keys 在下一次 sample 變成 false，未知 keys 被忽略；以 npm run build 和 npm run dev 手動按鍵驗證兩位玩家各自移動、旋轉、射擊。
- [x] 2.3 交付 Tank Movement And Collision：updateGameState 根據 PlayerInput 與 deltaMs 更新坦克旋轉和前後移動，collision helpers 阻擋 arena bounds 與矩形障礙物，下一個 GameState 不能讓坦克離開 arena 或重疊障礙物；以 Vitest 覆蓋 movement、bounds blocking、obstacle blocking 並用 npm test 驗證。
- [x] 2.4 依「建立固定本地 1v1 戰鬥規則」交付 Projectile Combat And Match Flow：fire 在 reload 完成時建立 owner projectile，炮彈按 facing 方向移動，碰到障礙物或離開 arena 會移除，命中對手會加一分、清空炮彈、重設雙方出生點、round 加一，到三分時 status 變成 match-over 並設定 winnerId；以 Vitest 覆蓋 projectile removal、hit scoring、round reset、三分 match-over 並用 npm test 驗證。

## 3. Canvas 呈現與 React 整合

- [x] 3.1 交付 Canvas Rendering From GameState：renderGame(ctx, state) 只從 GameState 繪製 arena、障礙物、雙方坦克、 facing direction、炮彈、scores、round、match status 和 winner，不改變傳入的 GameState；以 npm run build、render no-mutation unit assertion 或同等內容 review、以及 npm run dev 視覺檢查驗證。
- [x] 3.2 將 React shell 串接 input sampling、updateGameState、renderGame 和 requestAnimationFrame，讓 local match 在 Canvas 中連續推進，match-over 後停止模擬並提供 new match action 重新建立初始 GameState；以 npm run dev 手動完成一場三分制 1v1 match 驗證。
- [x] 3.3 完成第一畫面的 responsive 遊戲 UI：src/App.tsx 與 src/styles.css 顯示 Canvas、比分、回合、勝利狀態、必要控制提示與 new match action，且不是 landing page；以 npm run dev 在桌面瀏覽器檢查文字不重疊、Canvas 不空白、遊戲控制可用。

## 4. 驗證與交接

- [x] 4.1 依「用 Vitest 驗證核心規則並用 build 驗證整合」交付 Local Verification：在 src/game/__tests__/update.test.ts 覆蓋 deterministic update、arena blocking、obstacle blocking、projectile obstacle/arena removal、hit scoring、round reset、三分 match-over；以 npm test 驗證所有 game-rule tests 通過。
- [x] 4.2 完成 Phase 1 handoff verification：執行 npm test 與 npm run build，並以 npm run dev 手動確認本地瀏覽器不需 HTTP API server 或 Socket.IO server 即可玩到 winner 畫面，PlayerInput 與 GameState exports 可供後續 add-node-socket-server phase 引用；以命令輸出和手動檢查紀錄驗證。
