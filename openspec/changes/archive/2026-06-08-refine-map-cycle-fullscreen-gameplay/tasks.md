## 1. Contracts 與 Map-Cycle Lifecycle

- [x] 1.1 交付「Rename MatchConfig totalRounds to roundsPerMap」與「Stable Local Game Contracts / Local Map-Cycle Setup」：`MatchConfig` 使用 `roundsPerMap`，supported setup constants 改為 3/5/7 rounds per map，invalid value 留在 pre-match，GameState 保留 serializable current map、round within map cycle、scores、map vote state 與 mapCycle identity；以 focused Vitest assertions、`npm run build` 驗證不再有 `totalRounds` 誤用。
- [x] 1.2 交付「Model an endless map-cycle lifecycle」與「Projectile Combat And Match Flow」：non-final map-cycle hit 進 `round-over` 後只能 Next Round 同 map，map-cycle final hit 進 `round-over` 後才能進 `map-vote`，map vote resolved 後 round reset to 1、mapCycle increments、selected map applied、scores preserved；以 `src/game/__tests__/update.test.ts` 與 `src/game/__tests__/matchFlow.test.ts` 覆蓋 state transitions。
- [x] 1.3 交付「Remove Phase 1.5 match-over behavior from active flow」：local update flow 不產生 match-over、不設定 final winner、UI 不顯示 final match winner；以 Vitest 覆蓋 round equal to `roundsPerMap` 的 hit 結果是 `round-over` 並接續 map vote，而不是 match completion。
- [x] 1.4 交付「Keep map voting pure and future multiplayer-shaped」與「Local Map Voting」：vote data 仍以 generic voter ids / eligible map ids 表示，unique highest vote 不呼叫 tie-breaker，tied highest vote 只透過 injected tie-breaker，invalid voter/map 不完成 resolution；以 `src/game/__tests__/mapVoting.test.ts` 覆蓋兩人同 map、兩人不同 map、三人多數、pending、invalid cases。
- [x] 1.5 保持「Local Map Catalog」契約：`training-yard` 與 `crossfire` 仍是 serializable `MapDefinition`，兩張 map 的 spawns/obstacles 可套用到 next map cycle；以 map catalog tests 驗證兩張 map 存在、配置不同、JSON serialization 等價。

## 2. Fullscreen Gameplay UI 與 Rendering

- [x] 2.1 交付「Make the game shell fullscreen with overlay UI」與「Local Browser Game Shell」：playing 狀態 Canvas 佔主要 viewport，HUD/score/round/map/status 使用 overlay 或邊角資訊，setup/vote/controls 不再以固定上方或下方 document-flow 區塊壓縮 Canvas；以 `npm run dev` 桌面與窄 viewport 截圖/人工檢查驗證 Canvas 為主要可視區。
- [x] 2.2 交付「Local Map-Cycle Lifecycle Views」：pre-match setup、round-over Next Round、round-over Map Vote、map-vote controls 都以 overlay/modal 呈現在 fullscreen shell 上，且 action visibility 依 `round < roundsPerMap` 或 `round === roundsPerMap` 正確切換；以 browser/manual flow 檢查 3/5/7 setup、non-final Next Round、final Map Vote、same-map vote、split-map tie path。
- [x] 2.3 交付「Canvas Rendering From GameState」：Canvas/HUD 顯示 current map、round within map cycle、mapCycle identity、scores、status、tanks、obstacles、projectiles，且 render 不 mutate GameState；以 `src/game/__tests__/render.test.ts` no-mutation tests 覆蓋 training-yard/crossfire，並以 `npm run dev` 視覺檢查兩張 map 障礙物差異。

## 3. Current Specs 與 Roadmap Handoff

- [x] 3.1 交付「Update roadmap handoff as part of implementation completion」與「Roadmap Records Phase Handoff」：完成 runtime/tests 後更新 `openspec/specs/tank-game-roadmap/spec.md` Phase 1.5 row 的 Status、Completion Standard、Delivered、Handoff To Next Phase，明確記錄 fullscreen gameplay-first layout、roundsPerMap、endless map-cycle、map vote after completed map cycle、serializable contracts；以內容審查與 `spectra validate "refine-map-cycle-fullscreen-gameplay"` 驗證 handoff artifact 可被 Phase 2 讀取。
- [x] 3.2 交付「Proposals Reference Current Specs」：更新 `openspec/specs/tank-game-roadmap/spec.md` Phase 2 `add-node-socket-server` Depends On / Handoff context，使 Phase 2 明確依賴 refined `frontend-game` current behavior，而不是 superseded `totalRounds` 或 per-round-vote behavior；以內容審查確認 Phase 2 row 指向 roundsPerMap、MapDefinition、MapVoteState、mapCycle lifecycle contracts。

## 4. Verification 與 Handoff

- [x] 4.1 交付「Local Verification」 automated coverage：`npm test` 覆蓋 deterministic update、movement/collision regressions、roundsPerMap setup、non-playing pause、same-map next round、map-cycle-complete map vote、selected-map next cycle reset、score preservation、no match-over production、map catalog、map vote resolver、render no-mutation；以 `npm test` passing output 驗證。
- [x] 4.2 完成 integration verification：執行 `npm run build`，以 `npm run dev` 手動確認 fullscreen gameplay-first desktop/narrow layout、3/5/7 rounds per map setup、non-final round Next Round、final map-cycle Map Vote、same-map vote、split-map random tie-breaker path、training-yard/crossfire visual difference，最後執行 `spectra analyze "refine-map-cycle-fullscreen-gameplay" --json` 與 `spectra validate "refine-map-cycle-fullscreen-gameplay"` 確認 artifacts 無 Critical/Warning 且 validation 通過。
