## Context

Phase 1 已交付可執行的本地 React/Vite TankWar，核心狀態在 `GameState`，遊戲規則由 `updateGameState` 推進，地圖目前以固定 arena、spawn、obstacles 常數存在。Roadmap Phase 1.5 要在 Phase 2 Socket.IO 前補齊本地 match setup、map catalog、map voting 與可序列化契約，讓 networking 階段只負責傳輸既有資料形狀，而不是同時設計 match lifecycle。

目前限制是 local playable game 仍維持雙人共用鍵盤；多人只作為資料結構擴充方向。Phase 1.5 不引入 server、database 或 room 概念，所有新行為都必須在本地瀏覽器可手動驗證，核心決策邏輯必須可用 Vitest 驗證。

## Goals / Non-Goals

**Goals:**

- 建立 pre-match setup，讓玩家在模擬開始前選固定總回合數。
- 將 match 從 first-to-three 改為固定 N rounds，支援 3、5、7 三個 local 選項，預設 3。
- 將現有 hard-coded map 轉成 `training-yard`，並新增第二張 local test map `crossfire`。
- 建立 `MatchConfig`、`MapDefinition`、`MapVoteState`、`MapId` 等可序列化契約，供未來 Socket.IO 階段沿用。
- 建立 round lifecycle：`pre-match` -> `playing` -> `round-over` -> `map-vote` -> `playing` -> `match-over`。
- 建立不寫死兩位玩家的 map vote resolver；最高票唯一時直接選該 map，最高票並列時使用可注入 tie-breaker。
- 更新 React UI 顯示 setup、round-over、map voting、目前地圖、round progress、winner。
- 以 Vitest 覆蓋 fixed-round lifecycle、map catalog、vote resolution、tie-breaker determinism，並以 build 驗證整合。

**Non-Goals:**

- 不建立 Node.js、Express、Socket.IO、room、server authoritative loop、database map storage、match persistence 或 deployment。
- 不做 BO-N、first-to-N、draw/overtime/sudden death；目前固定 N rounds 且只提供奇數選項，讓本地 1v1 在 N 個 scored rounds 後有明確勝者。
- 不做 map editor、玩家自訂 map、遠端 map loading 或難易度平衡系統。
- 不改 keyboard control 基礎配置，不新增 AI 或 mobile touch controls。

## Decisions

### 將 match lifecycle 顯式建模

`GameStatus` 擴充為 `pre-match`、`playing`、`round-over`、`map-vote`、`match-over`。`updateGameState` 只在 `playing` 時推進坦克、reload timer 和炮彈；其他 status 回傳 clone，不推進模擬。命中時若目前 round 尚未達 `matchConfig.totalRounds`，狀態變成 `round-over` 並記錄 `roundWinnerId`；若命中完成最後一個 round，狀態變成 `match-over` 並設定 `winnerId`。

替代方案是讓 React UI 另外維護 setup/vote screen state，不放進 `GameState`。這會讓 Phase 2 需要重新定義 server/client lifecycle，違背 Phase 1.5 要交付可序列化 handoff contract 的目標。

### 將固定總回合數放進 MatchConfig

新增 `MatchConfig`，最小欄位為 `totalRounds`。本地 UI 支援 `SUPPORTED_ROUND_COUNTS = [3, 5, 7]`，預設 3。`round` 表示目前或剛結束的 1-based round number：playing round 2 時 `round = 2`；round 2 命中後進入 `round-over` 時仍為 2；投票完成開始下一 round 才遞增到 3。固定奇數總回合能避免目前 1v1 scored-round 模型出現同分。

替代方案是保留 `SCORE_LIMIT` first-to-three。這不符合使用者指定的固定 N rounds，也會讓每個 round 後投票的節奏和 match 結束條件不一致。

### 將地圖轉為 MapDefinition catalog

新增 `MapDefinition` 與 local map catalog。`MapDefinition` 包含 `mapId`、`name`、`difficulty`、`arena`、`spawns`、`obstacles`。現有 arena/spawn/obstacles 轉成第一張 map `training-yard`；新增第二張 map `crossfire` 作為 local voting 測試地圖。`difficulty` 使用 `easy`、`normal`、`hard` 字串 union；Phase 1.5 僅顯示或保留 difficulty metadata，不做難易度配對或篩選規則。

替代方案是保留 `constants.ts` 的單一 `OBSTACLES` 並只在 UI 顯示 map 名稱。這無法讓 collision/render/update 真正消費不同 maps，也不能作為未來 DB map records 的資料契約。

### 將 map voting 做成純函式與可注入 tie-breaker

新增 map vote helper，例如 `resolveMapVote(voteState, voterIds, chooseTieMap)`。`voteState.votes` 使用 player id 字串 keyed record 或等價 array shape，不使用 `p1MapVote`、`p2MapVote` 這類欄位。Resolver 只計算 `voterIds` 中已提交且 mapId 屬於 `eligibleMapIds` 的票；所有 voter 都有有效票時才產生 selected map。最高票唯一時直接回傳該 map；最高票並列時呼叫注入的 `chooseTieMap(tiedMapIds)`，測試可傳入固定函式，UI 可傳入基於 `Math.random` 的 wrapper。

替代方案是在 React event handler 直接寫 vote if/else 和 `Math.random()`。這會把核心規則綁在 UI，且 tie-breaker 無法穩定測試。

### 讓 React shell 管理 setup/vote actions，updateGameState 僅負責 playing simulation

React shell 負責使用者 action：選 totalRounds、開始 match、進入 map vote、提交玩家 map votes、套用 resolved map、開始下一 round、新 match reset。game modules 負責純資料建立與規則計算：根據 `MapDefinition` 建立 round state、根據 `GameState` 和 inputs 推進 playing frame、根據 vote data 決定下一 map。Canvas renderer 從 `GameState` 顯示目前地圖、arena、obstacles、tanks、projectiles、scores、round、status、winner。

替代方案是讓 `updateGameState` 自動從 `round-over` 推進到 `map-vote` 或自動選 map。這會讓 UI 無法呈現 round summary，也會讓使用者投票時機不可控。

### 用 tests 保護 map vote 與 fixed-round lifecycle

新增 Vitest 覆蓋 map catalog 至少兩張 map、map data 可序列化、vote resolver 多人資料結構、唯一最高票、平票 injected tie-breaker、未完成票 pending、固定 N rounds 不是 first-to-N、非 playing status 不推進 simulation、final round match-over。既有 movement/collision/projectile tests 保留，並改成透過 selected map 建立初始 state。

替代方案只做 manual browser testing。這會讓 Phase 2 依賴的 match/vote contract 在重構時沒有保護。

## Implementation Contract

**Observable behavior:** 開啟本地 frontend 後，遊戲不會立即開始模擬，而是顯示 pre-match setup。使用者選擇 3、5 或 7 rounds 並開始 match 後，第一 round 使用 `training-yard`。每次非 final round 命中後，畫面停止模擬並顯示 round winner；使用者進入 map vote 後，P1 與 P2 各選下一張 map。若兩人選同一張，下一 round 使用該 map；若兩人選不同 map，系統從並列最高票 maps 中用可控 random 選出下一張。完成固定總回合後，畫面顯示 match winner，直到使用者開始 new match。

**Interface / data shape:** `src/game/types.ts` 匯出 `MapId`、`MapDifficulty`、`MapDefinition`、`MatchConfig`、`MapVoteState`、`MapVoteResolution` 或等價可序列化型別。`GameStatus` 包含 `pre-match`、`playing`、`round-over`、`map-vote`、`match-over`。`GameState` 包含既有 arena/tanks/projectiles/obstacles/scores/round/status/winnerId，並新增或等價表示 `matchConfig`、`currentMapId`、`roundWinnerId`、`mapVote`、`availableMapIds`。Map voting votes 使用可擴充 player id keyed data，不使用兩個固定欄位表示兩名玩家投票。Map catalog 至少提供 `training-yard` 與 `crossfire`。

**Failure modes:** Invalid round count 不會開始 match；UI 只能提交 3、5、7。未知 mapId 或非 eligible map vote 不會完成 vote resolution。缺少任一 required voter 的有效票時，resolution 狀態保持 pending，不開始下一 round。Canvas context 失敗時維持既有 fallback。`pre-match`、`round-over`、`map-vote`、`match-over` 狀態下 `updateGameState` 不推進坦克、reload timer 或 projectile movement。

**Acceptance criteria:** `npm test` 必須通過既有 game-rule tests，以及新增的 map catalog、map vote、fixed-round lifecycle tests。`npm run build` 必須通過 TypeScript 與 Vite build。手動驗證時，本地瀏覽器不需 backend 即可選 round count、完成第一 round、進入 map voting、用兩張 map 測試相同票與不同票結果、完成固定總回合並看到 winner。

**Scope boundaries:** In scope 是 local frontend、serializable local contracts、local map catalog、local match setup/vote UI、pure vote resolver、fixed-round local rules、tests。Out of scope 是 backend transport、database persistence、remote map loading、多於兩名玩家的可操作 UI、draw/overtime、map editor、deployment。

## Risks / Trade-offs

- [Risk] 擴充 `GameState` 會讓既有 update/render tests 需要一起調整 -> Mitigation: 先保留既有必備欄位，新增欄位以可序列化 plain object 表示，並用 clone/no-mutation tests 保護。
- [Risk] fixed N rounds 和目前 score limit 行為不同，可能讓舊測試誤導 apply -> Mitigation: 在 tasks 中明確要求替換 first-to-three 測試為 fixed-round match-over 測試。
- [Risk] vote resolver 為未來多人保留結構，但目前 `PlayerId` 仍是 p1/p2 -> Mitigation: resolver 接收 string voter ids 或等價 shape，local UI 只傳 p1/p2，避免把多人行為做進本次 UI。
- [Risk] random tie-breaker 造成測試不穩 -> Mitigation: tie-breaker 必須透過函式注入，Vitest 使用固定函式驗證輸出。
- [Risk] 新 UI 狀態變多導致第一畫面擁擠 -> Mitigation: setup、round-over、map-vote 使用同一個本地 game shell 內的模式化區塊，不做 landing page，也不把 Canvas 包在多層 cards。
