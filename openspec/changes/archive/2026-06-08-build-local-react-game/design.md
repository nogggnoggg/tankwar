## Context

目前專案只有 Spectra artifacts，尚未有可執行的前端程式。openspec/specs/tank-game-roadmap/spec.md 的 Phase 1 要求建立本地 React/Vite 遊戲，學習焦點是 React、TypeScript、Canvas，以及本地 game state 架構；交付後要讓後續 Socket.IO 階段能沿用 PlayerInput 與 GameState 形狀。

## Goals / Non-Goals

**Goals:**

- 建立可用 npm scripts 啟動、測試、建置的 Vite React TypeScript app。
- 在第一個畫面直接提供本地 1v1 TankWar 遊戲，不做 landing page。
- 以 HTML Canvas 呈現 arena、障礙物、雙方坦克、炮彈、分數、回合與勝利狀態。
- 將 PlayerInput、GameState、初始狀態、輸入採樣、update loop、collision、render 拆成清楚的 TypeScript 模組。
- 讓 update logic 可用固定 state、input、deltaMs 做 deterministic tests。
- 用本地測試覆蓋移動阻擋、炮彈碰撞、得分、回合 reset、三分勝利，並用 build 驗證 React/Vite 整合。

**Non-Goals:**

- 不加入 Node.js、Express、Socket.IO、room、server authoritative loop、match persistence 或 deployment。
- 不做線上配對、登入、排行榜、資料庫、API contract 或跨裝置同步。
- 不加入 AI 對手、手機觸控控制、音效、圖片素材 pipeline 或複雜地圖編輯器。
- 不把 archived changes 當成目前系統行為來源；本 change 以 roadmap Phase 1 和本 proposal/spec 為準。

## Decisions

### 使用 Vite React TypeScript 作為本地前端殼層

採用 Vite + React + TypeScript，因為 Phase 1 的重點是快速建立可執行的 browser game，同時保留 TypeScript contract 給後續 networking phase。package scripts 固定為 dev、test、build；build 以 TypeScript 檢查加 Vite bundle 作為整合驗證。

替代方案：手寫單頁 HTML/Canvas 或使用大型遊戲引擎。手寫 HTML 會降低 React 學習價值，也缺少 Vite/TypeScript 專案結構；大型引擎會遮蔽本階段要練習的 game state、update、collision、render 邊界。

### 將 PlayerInput 和 GameState 設為序列化契約

PlayerInput 和 GameState 從 src/game/types.ts 匯出，並且只含可複製、可序列化的 primitive、array、plain object 值。建議契約如下：PlayerId 為 p1 或 p2；PlayerInput 包含 moveForward、moveBackward、turnLeft、turnRight、fire；GameState 包含 arena、tanks、projectiles、obstacles、scores、round、status、winnerId。status 使用 playing 與 match-over，回合 reset 在命中更新內立即完成，不新增暫停中的 round-over 狀態。

替代方案：讓 React component state 或 Canvas object 直接保存遊戲狀態。這會讓後續 Socket.IO input/state handoff 困難，也會讓純邏輯測試必須依賴 DOM 或 Canvas。

### 將 update collision render 拆成可測模組

React shell 只負責 lifecycle、keyboard listener、requestAnimationFrame 和 Canvas ref。game modules 負責實際遊戲：createInitialGameState 建立初始狀態，input module 維護 pressed keys 並輸出每位玩家的 PlayerInput，updateGameState 接收 GameState、Record<PlayerId, PlayerInput>、deltaMs 並回傳下一個 GameState，collision module 提供幾何碰撞與阻擋判斷，renderGame 只用 CanvasRenderingContext2D 和 GameState 繪圖。

替代方案：把 update 和 render 寫在 App component 內。這會快速完成 demo，但 apply 階段不容易測試碰撞和得分，也不符合 roadmap 要求的 separated game state、update、collision、render modules。

### 建立固定本地 1v1 戰鬥規則

本地規則採用固定 arena 與常數，讓測試和手動驗證一致。建議 arena 為 960x640，玩家一從左側出生並朝右，玩家二從右側出生並朝左；地圖放置少量矩形障礙物。坦克用旋轉和前後移動控制，障礙物與 arena bounds 會阻擋坦克。fire 在 reload timer 完成時建立 owner projectile；炮彈碰到障礙物或離開 arena 會移除；炮彈命中對手會替 shooter 加一分、清空炮彈、重設雙方位置並增加 round。先得到三分者讓 GameState.status 變成 match-over 並設定 winnerId。

替代方案：用生命值、破壞地形或多回合 lobby 流程。這些規則會擴大 Phase 1，且不是後續 Socket.IO 合約需要的最小本地 foundation。

### 用 Vitest 驗證核心規則並用 build 驗證整合

測試放在 src/game/__tests__/update.test.ts，直接呼叫 game modules，不透過 Canvas 截圖或 React testing library 驗證核心規則。Vitest 測 deterministic update、bounds/obstacle blocking、projectile removal、hit scoring、round reset、三分 match-over。npm run build 驗證 React shell、TypeScript types 和 Vite bundle 能整合。

替代方案：只做 manual browser testing。這無法保護後續 networking 階段依賴的 PlayerInput/GameState/update contract，也容易讓 collision 行為在重構時漂移。

## Implementation Contract

**Observable behavior:** 執行 npm run dev 後，瀏覽器顯示可操作的 local TankWar 畫面。玩家一使用 W/S/A/D/Space，玩家二使用 ArrowUp/ArrowDown/ArrowLeft/ArrowRight/Enter。雙方可以移動、旋轉、射擊、被障礙物和 arena bounds 阻擋、得分、重設回合；任一方到三分時畫面顯示 winner，模擬停止推進，使用者可在本地開始 new match。

**Interface / data shape:** src/game/types.ts 匯出 PlayerId、Vector2、PlayerInput、TankState、ProjectileState、ObstacleState、GameStatus、GameState。PlayerInput 的必備欄位是 moveForward、moveBackward、turnLeft、turnRight、fire。GameState 的必備資料是 arena.width、arena.height、tanks、projectiles、obstacles、scores、round、status、winnerId。updateGameState(state, inputs, deltaMs) 回傳新的 GameState，不讀 DOM、Canvas、React state、random number 或 wall-clock time。renderGame(ctx, state) 只負責繪圖，不改變 state。

**Failure modes:** 未支援的 keyboard keys 會被忽略。Canvas context 取得失敗時，React shell 顯示無法初始化 Canvas 的本地 fallback 訊息，且不啟動 animation loop。status 為 match-over 時，updateGameState 保留分數與 winnerId，不再更新坦克移動、reload timer 或炮彈位置，直到使用者透過 new match action 重建初始 GameState。

**Acceptance criteria:** npm test 必須通過 deterministic update、bounds blocking、obstacle blocking、projectile obstacle/arena removal、hit scoring、round reset、三分 match-over 測試。npm run build 必須通過 TypeScript 與 Vite build。手動驗證時，本地瀏覽器不需 server 即可玩一場 1v1 到三分結束，Canvas 會顯示場地、障礙物、雙方坦克、炮彈、分數、round 和 winner。

**Scope boundaries:** In scope 是 package/tooling、React app shell、CSS layout、Canvas renderer、game modules、local keyboard controls、local tests、.gitignore 更新。Out of scope 是 backend、Socket.IO events、rooms、server authoritative state、persistence、deployment、online UX、assets/audio pipeline、mobile controls。

## Risks / Trade-offs

- [Risk] requestAnimationFrame 的 delta 可能因 tab 暫停造成單次更新過大 -> Mitigation: update loop 對 deltaMs 設上限，測試以固定 deltaMs 驗證核心規則。
- [Risk] Canvas 在 high-DPI 螢幕上模糊 -> Mitigation: renderer 或 React shell 依 devicePixelRatio 設定 backing store，並維持 CSS 尺寸穩定。
- [Risk] 雙人共用鍵盤可能受 keyboard ghosting 影響 -> Mitigation: 使用常見 WASD、Space、Arrow、Enter 映射，且 input module 以 pressed-key set 維護狀態，避免 keydown repeat 造成多次 fire 事件。
- [Risk] Phase 1 過度設計會拖慢後續學習流程 -> Mitigation: 保持 local-only，固定地圖與三分勝利，不引入 networking、room 或 persistence 抽象。
