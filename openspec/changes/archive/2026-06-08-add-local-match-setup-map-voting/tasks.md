## 1. Contracts And Map Data

- [x] 1.1 依「Stable Local Game Contracts」與「將固定總回合數放進 MatchConfig」交付 serializable Phase 1.5 contracts：在 game types/constants 中新增或等價匯出 MapId、MapDifficulty、MapDefinition、MatchConfig、MapVoteState、MapVoteResolution、SUPPORTED_ROUND_COUNTS = [3, 5, 7]、default totalRounds 3，並讓 GameStatus 能表達 pre-match、playing、round-over、map-vote、match-over；以 npm run build 和 serialization-focused unit assertions 驗證 contract 只含 primitive、array、plain object 值。
- [x] 1.2 依「Local Map Catalog」與「將地圖轉為 MapDefinition catalog」交付 local map catalog：將現有 arena/spawn/obstacles 轉成 training-yard MapDefinition，新增 crossfire MapDefinition，讓 create round state 可從 selected MapDefinition 取得 arena、spawns、obstacles；以 Vitest 覆蓋 catalog 至少兩張 map、mapId 為 training-yard/crossfire、兩張障礙物配置不同、MapDefinition 可序列化。
- [x] 1.3 依「Local Map Voting」與「將 map voting 做成純函式與可注入 tie-breaker」交付 pure vote resolver：新增 map vote helper，vote data 不使用 p1MapVote/p2MapVote 固定欄位，resolver 在缺少 required voter 有效票時回傳 pending，唯一最高票直接選 map，最高票並列時只透過 injected tie-breaker 決定 selectedMapId；以 Vitest 覆蓋 pending、兩人同票、兩人不同票 tie-breaker、三名 voter 多數票、invalid map vote 不完成 resolution。

## 2. Match Lifecycle And Game Rules

- [x] 2.1 依「Local Match Setup」與「將 match lifecycle 顯式建模」交付 pre-match setup state：new match 先建立 pre-match GameState，invalid round count 不開始 match，選 3/5/7 後建立 MatchConfig 並從 round 1、training-yard、playing status 開始；以 Vitest 覆蓋初始 pre-match 不推進 simulation、選 5 rounds 產生 totalRounds 5、invalid round count 留在 pre-match。
- [x] 2.2 依「Projectile Combat And Match Flow」交付 fixed-round scoring：移除 first-to-three/SCORE_LIMIT 作為 match-over 條件，projectile hit 在非 final round 加分後進入 round-over 並設定 roundWinnerId，final configured round hit 後進入 match-over 並設定最高分 winnerId；以 Vitest 覆蓋 totalRounds 3 的 round 1/2 hit 進 round-over、round 3 hit 進 match-over、非 playing status 不推進 tanks/reload/projectiles。
- [x] 2.3 依「Projectile Combat And Match Flow」與 map-vote transition 交付 selected-map next round reset：map-vote 完成後使用 selected MapDefinition 重設 tanks、arena、obstacles、projectiles，round 從剛結束的 N 遞增到 N+1，scores 保留，status 回到 playing；以 Vitest 覆蓋選 training-yard 與選 crossfire 都會套用對應 map data 並清空 projectiles。

## 3. React Shell And Rendering

- [x] 3.1 依「讓 React shell 管理 setup/vote actions，updateGameState 僅負責 playing simulation」交付 local UI actions：React shell 負責選 totalRounds、start match、round-over 進入 map-vote、P1/P2 submit map votes、套用 resolved map 開始下一 round、new match 回到 pre-match，updateGameState 只在 playing status 被呼叫；以 npm run build 和 npm run dev 手動檢查 setup/vote/new match actions 可用且不需要 backend。
- [x] 3.2 依「Local Round Lifecycle Views」交付第一畫面的 Phase 1.5 UI：畫面顯示 total round selection、current round progress、current map name/difficulty、scores、round winner、map vote controls、match winner，且仍是 playable game shell 不是 landing page；以 npm run dev 桌面與窄 viewport 手動檢查文字不重疊、Canvas 不空白、狀態切換清楚。
- [x] 3.3 交付 Canvas rendering update for current GameState：renderGame 從 GameState 顯示目前 map identity、arena、obstacles、tanks、projectiles、scores、round、status、winner，且 render 不改變傳入 GameState；以 npm run build、render no-mutation assertion、以及 npm run dev 視覺檢查 training-yard/crossfire 障礙物差異驗證。

## 4. Verification And Handoff

- [x] 4.1 依「用 tests 保護 map vote 與 fixed-round lifecycle」與「Local Verification」交付 automated verification：新增/更新 Vitest 覆蓋 deterministic update、movement/collision regressions、map catalog、map vote pending/unique/tied/multiplayer-shaped resolution、fixed-round round-over、selected-map reset、match-over、non-playing pause；以 npm test 驗證所有 tests 通過。
- [x] 4.2 完成 Phase 1.5 handoff verification：執行 npm test 與 npm run build，並以 npm run dev 手動確認可以選 3/5/7 rounds、完成非 final round、進入 map voting、測試兩人選同 map 與不同 map、套用 training-yard/crossfire、完成 fixed total rounds 顯示 winner；以命令輸出和手動檢查紀錄驗證 match config、map definition、map vote contracts 可供 add-node-socket-server phase 引用。
