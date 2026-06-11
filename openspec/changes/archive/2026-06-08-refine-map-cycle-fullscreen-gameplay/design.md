## Context

`add-local-match-setup-map-voting` 已把本機遊戲擴充為 pre-match setup、local map catalog、map vote 與固定 round 數流程，但實作後暴露兩個語意問題。第一，playing 畫面仍用一般頁面流排版，上方資訊與 vote 區塊壓縮 Canvas，對小螢幕電腦不利。第二，現有 `MatchConfig.totalRounds` 被解讀為整場 match 的總 rounds，導致每個 non-final round 後都要 vote map；使用者確認後的正確模型是每張 map 固定打 N rounds，打完該 map cycle 後才 vote 下一張 map，且 Phase 1.5 不定義整場 match end condition。

目前 relevant runtime modules 是 React shell、CSS layout、game contracts、default state construction、update loop、match transition helpers、Canvas renderer 與 Vitest coverage。這次 change 不新增 backend，也不新增外部 dependency。

## Goals / Non-Goals

**Goals:**

- 將 setup 選項語意改為 `roundsPerMap`，支援 3、5、7。
- 將 local gameplay 改為 endless map-cycle：每張 map 打完 N rounds 後才進入 map vote。
- 保留累積 scores，但移除 Phase 1.5 的 match-over/end condition 行為。
- 將 playing 畫面改為 fullscreen gameplay-first，Canvas 佔主要 viewport，HUD/action 以 overlay 呈現。
- 讓 pre-match setup、round-over、map-vote 以 overlay/modal 呈現在同一個 fullscreen shell 上。
- 更新 `frontend-game` 與 `tank-game-roadmap` spec deltas，並要求 apply 完成後同步更新 current roadmap handoff。

**Non-Goals:**

- 不新增 Node.js、Express、Socket.IO、rooms、server authoritative loop、database maps、map editor、touch controls、AI 或 deployment。
- 不定義整場 match-over 條件、固定 map cycle 數、best-of、first-to 或 tournament scoring。
- 不改變現有兩位本機 keyboard players 的 key bindings。
- 不把 random tie-breaker 寫死在 update loop 或 React render path；tie-breaker 仍必須可注入或可控制。

## Decisions

### Rename MatchConfig totalRounds to roundsPerMap

`MatchConfig.totalRounds` 會被重新命名為 `MatchConfig.roundsPerMap`，搭配 `SUPPORTED_ROUNDS_PER_MAP` 與 `DEFAULT_ROUNDS_PER_MAP`。這是 breaking contract change，但它避免 Phase 2 Socket.IO 依賴錯誤語意。UI copy 也要從 total rounds / fixed total rounds 改成 rounds per map。

Alternative considered: 保留 `totalRounds` 但在文件中重新說明它其實是 per-map rounds。這會讓名稱和行為長期不一致，Phase 2 event contract 很容易再把它誤用成整場 match length，因此不採用。

### Model an endless map-cycle lifecycle

GameState 需要表達目前 map cycle 的進度。最小 contract 是 `round` 加 `matchConfig.roundsPerMap`；若 UI 或 Phase 2 handoff 需要顯示第幾張 map，實作可新增 serializable `mapCycle` number，從 1 開始並在 map vote resolved 後遞增。Scores 在 map cycles 之間保留累積。

Projectile hit 後一律先進入 `round-over`，讓使用者看到 round winner。`round-over` 的後續 action 由 `round >= roundsPerMap` 決定：未完成該 map cycle 時顯示 Next Round 並重設同一張 map 的下一 round；完成該 map cycle 時顯示 Map Vote 並進入 `map-vote`。Map vote resolved 後以 selected map 開始下一個 map cycle，round 回到 1。

Alternative considered: 第 N round 命中後直接進入 `map-vote`。這會省一個 action，但玩家看不到最後一 round 的結果摘要，且和 non-final round-over 的 pause model 不一致，因此不採用。

### Remove Phase 1.5 match-over behavior from active flow

Phase 1.5 的 local match 是 endless map-cycle，因此 update logic 不應產生 `match-over`，React shell 不應依賴 match winner UI，tests 不應驗證 final configured round winner。若既有 `winnerId` 或 `match-over` literal 暫時保留以降低重構風險，它們在這個 phase 的 accepted behavior 中必須維持未使用；preferred implementation 是讓 active GameStatus 只包含 `pre-match`, `playing`, `round-over`, `map-vote`。

Alternative considered: 保留固定 N rounds 後 match-over，再在 match-over 後 vote 下一張 map。這會把 match 和 map cycle 混在一起，與使用者確認的 endless model 不符，因此不採用。

### Make the game shell fullscreen with overlay UI

`App.tsx` 應改為單一 fullscreen shell。`canvas-stage` 以 viewport 為主，在保持 arena aspect ratio 的前提下最大化可玩區。Score、round progress、current map、status 放在 absolute overlay HUD。Pre-match setup、round-over action、map-vote controls 以 modal/overlay 疊在 Canvas 上，不再占用固定 document flow 高度。Controls help 可以只在 setup overlay 或 compact overlay 顯示，不得在 playing 時壓縮 Canvas。

Alternative considered: 只縮小 top-bar/match-panel 字體與 spacing。這無法解決小螢幕上 Canvas 被上半部區塊切走的根因，因此不採用。

### Keep map voting pure and future multiplayer-shaped

既有 map vote helper 的方向正確：vote state 以 voter ids 和 map ids 表示，不使用 p1/p2 hardcoded vote fields；tie resolution 使用 injected tie-breaker。這次 change 只調整它被呼叫的 timing，不改成 UI 內隨機決定，也不把 vote data 寫死為兩人。

Alternative considered: 因為目前只有兩位 local players 而簡化成兩個 React state 欄位。這會破壞 Phase 2 多人擴充和 deterministic tests，因此不採用。

### Update roadmap handoff as part of implementation completion

Apply 完成後必須同步更新 `openspec/specs/tank-game-roadmap/spec.md` 的 Phase 1.5 row 與 Phase 2 dependency/handoff context。Phase 1.5 的 delivered state 要記錄 fullscreen gameplay-first layout、roundsPerMap、endless map-cycle、map vote after map cycle、serializable contracts。Phase 2 `add-node-socket-server` 的 Depends On 必須指向這些 current contracts，而不是舊的 totalRounds/per-round-vote 語意。

Alternative considered: 只更新 `frontend-game` spec。這會讓 Phase 2 agent 從 roadmap 看到過期的 Phase 1.5 summary，因此不採用。

## Implementation Contract

Behavior:

- New local setup displays choices 3, 5, and 7 as rounds per map, not match total rounds.
- Playing view uses a fullscreen gameplay-first shell. Canvas remains visible and dominant on desktop and narrow viewports; HUD and controls do not create a persistent top or bottom layout band during playing.
- When a player scores before the current map cycle reaches `roundsPerMap`, GameState becomes `round-over`; gameplay simulation pauses; UI exposes Next Round; next round keeps the same current map, increments round by one, clears projectiles, resets tanks, and preserves scores.
- When a player scores on round `roundsPerMap`, GameState becomes `round-over`; gameplay simulation pauses; UI exposes Map Vote; entering map vote waits for all required voters and resolves using the pure vote resolver.
- When map vote resolves, the selected map becomes current, round resets to 1, scores are preserved, projectiles are cleared, tanks spawn from the selected map, and a new map cycle begins.
- No local action or update path produces a completed match winner in Phase 1.5.

Interface / data shape:

- `MatchConfig` uses `roundsPerMap: number`.
- Supported setup constants use rounds-per-map naming and values 3, 5, 7.
- GameState contains current map identity, available map ids, map vote state when active, score values, current round within map, and optionally a serializable map cycle number.
- Map vote state remains generic over voter id strings and eligible map ids.

Failure modes:

- Invalid rounds-per-map values do not start gameplay and keep the app in pre-match setup.
- Invalid voter ids or invalid map ids do not complete map vote resolution.
- A tie-breaker returning a map outside the tied highest candidates falls back to deterministic safe behavior defined by the existing vote helper tests or an updated explicit fallback test.

Acceptance criteria:

- `npm test` covers setup gating, roundsPerMap naming, non-final round-over to next round on same map, map-cycle-final round-over to map vote, tied and unique map vote resolution, selected map next cycle reset, score preservation across map cycles, no match-over produced by local update flow, render no-mutation for both maps, and non-playing pause behavior.
- `npm run build` completes successfully.
- `npm run dev` manual verification confirms fullscreen gameplay-first desktop layout, narrow viewport layout, 3/5/7 setup choices, next-round behavior before map-cycle end, map vote only after N rounds on a map, same-map vote, split-map vote tie-breaker path, selected map visual difference, and roadmap handoff update.
- `spectra analyze refine-map-cycle-fullscreen-gameplay --json` has no Critical or Warning findings, and `spectra validate refine-map-cycle-fullscreen-gameplay` passes.

Scope boundaries:

- In scope: frontend local lifecycle, contracts, UI layout, local tests, current `frontend-game` spec delta, current `tank-game-roadmap` handoff update during apply.
- Out of scope: backend transport, server rooms, persistence, deployment, online player lifecycle, new map storage, and final match/tournament rules.

## Risks / Trade-offs

- [Risk] Renaming `totalRounds` to `roundsPerMap` touches multiple tests and UI labels. → Mitigation: update all references through TypeScript build and add targeted tests for the renamed contract.
- [Risk] Endless match removes current match-over behavior that Phase 1 tests covered. → Mitigation: update specs and tests so Phase 1.5 explicitly verifies no match-over in local map-cycle flow.
- [Risk] Fullscreen overlay UI can hide important Canvas content. → Mitigation: use compact HUD/overlay placement and verify desktop plus narrow viewport screenshots.
- [Risk] Roadmap and frontend spec can drift if only code changes. → Mitigation: include explicit task and verification for `openspec/specs/tank-game-roadmap/spec.md` and `openspec/specs/frontend-game/spec.md` update after implementation.

## Migration Plan

Implementation can be applied in-place because the app is local-only. Rollback is reverting this change's code and spec edits to the previous Phase 1.5 fixed-total-round/per-round-vote behavior.

## Open Questions

No open questions remain for Phase 1.5. Full match end conditions are intentionally deferred to a later proposal.
