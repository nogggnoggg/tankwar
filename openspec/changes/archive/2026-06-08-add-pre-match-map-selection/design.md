## Context

Phase 1.5 已經完成本機地圖目錄、固定 `roundsPerMap` 的 map-cycle 流程，以及每個 map cycle 結束後的 map voting。現有 `LOCAL_MAPS` 已包含 `training-yard` 與 `crossfire`，`createConfiguredMatch(roundsPerMap, mapId)` 也已具備用指定 map 建立初始 `GameState` 的能力。

目前缺口在 React pre-match setup：使用者只能選擇 rounds per map，按下 Start 後會透過 `startConfiguredMatch(roundsPerMap)` 使用 `DEFAULT_MAP_ID` 開始第一個 map cycle。因此玩家雖然之後可以在 map-vote 階段看到兩張地圖，卻不能在遊戲開始前看見並選擇第一張要玩的 map。

## Goals / Non-Goals

**Goals:**

- Pre-match setup 顯示本機 map catalog 中可選的 `training-yard` 與 `crossfire`。
- 使用者可以在 Start 前選擇 starting map。
- 第一個 map cycle 從使用者選定的 map 開始，並保持 round 為 1、mapCycle 為 1、分數歸零。
- 完整保留 Phase 1.5 的 post-map-cycle map voting 行為。
- 維持 `MapDefinition`、`MapId`、`MatchConfig`、`MapVoteState` 可序列化契約，讓 Phase 2 Socket.IO 可以沿用 setup/session state。

**Non-Goals:**

- 不新增資料庫、遠端 map loading、map editor 或 map 儲存 adapter。
- 不新增第三張以上 map；Phase 1.6 使用 Phase 1.5 已存在的兩張 local maps。
- 不變更 map-vote resolver、tie-breaker 注入方式、generic voter vote shape。
- 不恢復 Phase 1 原本的 local match-over 或 final winner 行為。
- 不開始 Phase 2 Socket.IO、server、room、network event 實作。

## Decisions

### Use existing local map catalog for setup choices

Pre-match setup 的 map choices SHALL 直接由現有 local map catalog 產生，而不是建立另一份 setup-only 清單。這讓開始前選 map 與 map-vote 階段使用同一組 `MapDefinition` 資料，避免兩個 UI 顯示不同 map 或 metadata 漂移。

替代方案：建立 hard-coded setup options。拒絕原因：之後若 map catalog 改成資料夾或資料庫來源，hard-coded setup options 會變成第二個需要同步維護的來源。

### Pass selected starting map into match start contract

Starting map SHALL 透過 match start helper 進入遊戲狀態，例如讓 `startConfiguredMatch` 接受 `roundsPerMap` 與 selected `MapId`，再由既有 match construction 流程建立 `currentMapId`、tank spawns、obstacles 與 arena。這比在 React 端 start 後直接 mutate `GameState.currentMapId` 更穩定，因為 spawn 與 obstacle 必須和 selected map 一起套用。

替代方案：Start 後只改 `GameState.currentMapId`。拒絕原因：這會造成畫面顯示的 map id 與實際 arena/spawn/obstacle state 不一致。

### Keep post-map-cycle voting unchanged

Phase 1.6 只補上第一個 map cycle 的可見選擇，不改 Phase 1.5 已完成的 map-cycle voting。`enterMapVote`、`submitMapVote`、vote resolver、required voter ids、eligible map ids、tie-breaker injection 仍應維持目前契約與測試覆蓋。

替代方案：將 pre-match map selection 重用為一輪投票。拒絕原因：這會讓遊戲開始前變成額外 voting state，偏離 Phase 1.6 只選 starting map 的需求，也會混淆之後多人投票資料模型。

### Keep selected starting map local and serializable

Selected starting map 在 Phase 1.6 SHALL 是本機 setup/session state 中的一個 `MapId` 值。它不需要新的 persistence layer，也不需要把 `MapDefinition` 本體複製到 React state；React state 僅保存選到的 id，真正 map definition 仍由 catalog 查詢。

替代方案：在 setup state 中存整個 `MapDefinition`。拒絕原因：id 比整份 definition 更適合作為未來 Socket.IO setup payload，且可避免 React state 和 catalog 內容不同步。

## Implementation Contract

Behavior:

- 初次載入或 New Session 後，pre-match setup 仍是進入 gameplay 前的唯一入口。
- Pre-match setup SHALL 同時顯示 rounds-per-map controls 與 starting-map choices。
- Starting-map choices SHALL 來自 local map catalog，並讓使用者至少能區分 map name 與 difficulty。
- 預設 selected starting map SHALL 是 `training-yard`。
- 使用者選擇 `crossfire` 並按 Start 後，下一個 `GameState` SHALL 是 `playing`，`currentMapId` SHALL 是 `crossfire`，round SHALL 是 1，`mapCycle` SHALL 是 1，scores SHALL 歸零，tank spawns 與 obstacles SHALL 來自 `crossfire`。
- 使用者不改 map selection 直接按 Start 時，第一個 map cycle SHALL 仍從 `training-yard` 開始。
- 使用者啟動 New Session 後，rounds-per-map selection 與 starting-map selection SHALL 回到預設值。
- 第一個 map cycle 完成後，post-map-cycle map voting SHALL 依 Phase 1.5 行為進入 `map-vote`，且 vote resolution 後仍會以選出的 map 開始下一個 map cycle、round reset to 1、scores preserved。

Interface / data shape:

- `startConfiguredMatch` or equivalent SHALL accept a selected starting map id in addition to `roundsPerMap`。
- The selected starting map value SHALL use the existing `MapId` contract or an equivalent serializable string id constrained to the local catalog。
- React SHALL keep only the selected map id as temporary pre-match setup state before Start。
- `MapDefinition`、`MapVoteState`、map-vote resolver shape、random tie-breaker injection SHALL remain unchanged。

Failure modes:

- Unsupported `roundsPerMap` values SHALL keep the game in pre-match setup as Phase 1.5 already requires。
- Unsupported starting map ids SHALL keep the game in pre-match setup and SHALL NOT start gameplay from an unknown map。
- Empty local map catalog handling is out of scope because Phase 1.6 depends on the static catalog containing `training-yard` and `crossfire`。

Acceptance criteria:

- Unit tests prove `startConfiguredMatch` or equivalent can start on `crossfire` with round 1、mapCycle 1、zero scores、selected-map obstacles/spawns。
- Unit tests prove the default start path still begins on `training-yard`。
- Unit tests prove invalid rounds-per-map and unsupported starting map id both keep gameplay from starting。
- Existing map voting tests continue to pass without changing vote resolver semantics。
- Browser verification confirms pre-match setup shows both `training-yard` and `crossfire` and the selected map is applied after Start。
- `npm test` and `npm run build` pass。

Scope boundaries:

- In scope: pre-match setup UI、selected starting map state、match start helper contract、focused tests、roadmap/spec handoff notes。
- Out of scope: database persistence、remote loading、map editor、additional maps、Socket.IO、room synchronization、final match-over logic、map-vote resolver redesign。

## Risks / Trade-offs

- [Risk] Setup UI and map-vote UI could drift if they render from different map lists. Mitigation: both flows derive options from the same local map catalog.
- [Risk] Applying only `currentMapId` without reconstructing map-specific state could mismatch the selected map and spawned objects. Mitigation: start gameplay through the match construction helper that already applies map definitions.
- [Risk] Pre-match overlay could crowd the fullscreen gameplay-first shell on small screens. Mitigation: keep setup controls compact and verify the browser layout at a narrow viewport during apply.
- [Risk] Adding selected map state could tempt Phase 1.6 into persistence or Socket.IO payload design. Mitigation: restrict the runtime change to local serializable ids and record Phase 2 handoff only in the roadmap/spec artifacts.
