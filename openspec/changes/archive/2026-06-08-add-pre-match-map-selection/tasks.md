## 1. Match Start Contract

- [x] 1.1 實作 Pass selected starting map into match start contract：`startConfiguredMatch` or equivalent 接受 selected `MapId` 並透過既有 match construction 建立第一個 map cycle；完成後選 `crossfire` 開始會得到 `playing`、`currentMapId` 為 `crossfire`、round 為 1、`mapCycle` 為 1、scores 歸零，且 spawns/obstacles 來自 selected map；用 `src/game/__tests__/matchFlow.test.ts` 的 Vitest cases 驗證 Requirement: Phase 1.6 Pre-Match Map Selection 與 Requirement: Local Map-Cycle Setup。
- [x] 1.2 實作 Keep selected starting map local and serializable：pre-match setup state 只保存 selected map id，不保存整份 `MapDefinition`；完成後 invalid `roundsPerMap` 仍停在 pre-match，unsupported map id 不會從未知 map 開始 gameplay；用 focused Vitest assertions 與 `npm run build` 驗證 serializable id contract 和 TypeScript integration。

## 2. Pre-Match Setup UI

- [x] 2.1 實作 Use existing local map catalog for setup choices：pre-match overlay 從 `LOCAL_MAPS` 顯示 `training-yard` 與 `crossfire`，每個 choice 至少顯示 map name 與 difficulty，預設選項為 `training-yard`；用 browser manual assertion 驗證 Requirement: Phase 1.6 Pre-Match Map Selection，並確認 UI 沒有 hard-code 第二份 map list。
- [x] 2.2 將 selected starting map UI state 接到 Start 與 New Session：完成後使用者在 setup 選 `crossfire` 再按 Start 會進入 `crossfire`，按 New Session 後 rounds-per-map 與 starting-map selection 回到預設值；用 browser manual assertion 驗證 first map cycle 與 reset behavior。

## 3. Map Voting Preservation

- [x] 3.1 保留 Keep post-map-cycle voting unchanged：完成後 first map cycle 結束仍在 configured final round 後進入 `map-vote`，eligible maps、generic voter votes、resolver tie-breaker injection、score preservation 與 next-cycle reset 行為不變；用 `src/game/__tests__/mapVoting.test.ts` 與 map-cycle Vitest cases 驗證 existing voting semantics 沒有 regressions。

## 4. Roadmap And Handoff Spec

- [x] 4.1 更新 Requirement: Roadmap Records Phase Handoff 與 Requirement: Proposals Reference Current Specs 的 current roadmap handoff：完成後 `openspec/specs/tank-game-roadmap/spec.md` 將 Phase 1.6 標成 completed，Delivered 記錄 pre-match map catalog display、starting-map selection control、selected-map startup behavior，Phase 2 handoff 包含 selected starting map；用 content review 與 `spectra validate --specs` 驗證 handoff spec 可作為 Phase 2 context。

## 5. Verification

- [x] 5.1 完成 Requirement: Local Verification：執行 `npm test` 驗證 match start、selected starting map、map-cycle voting、render/no-mutation 等測試通過，再執行 `npm run build` 驗證 React/Vite integration；用兩個命令的 successful exit code 作為完成標準。
- [x] 5.2 完成 Spectra proposal verification：執行 `spectra analyze add-pre-match-map-selection --json` 與 `spectra validate add-pre-match-map-selection`，Critical/Warning findings 為 0 且 validate 成功；用 CLI output 驗證 proposal、design、spec delta、tasks 與 implementation scope 一致。
