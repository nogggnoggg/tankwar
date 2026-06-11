## Summary

修正 Phase 1.5 的地圖輪替語意與遊戲畫面布局：playing 狀態改為 fullscreen gameplay-first，且 map vote 改為每張 map 打完固定 N rounds 後才進行。

## Motivation

目前 Phase 1.5 已實作的 layout 把資訊與投票區固定放在 Canvas 上方，會壓縮小螢幕電腦上的可操作遊戲區。現有流程也在每個非 final round 後進入 map vote，這與目標賽制不符；實際需求是每張 map 固定打 N rounds，該 map cycle 結束後才投票選下一張 map。

## Proposed Solution

- 將 pre-match 選擇值從 match total rounds 重新定義為 roundsPerMap，支援 3、5、7 rounds per map。
- 將 lifecycle 改為 endless map-cycle：pre-match setup -> playing -> round-over -> playing，直到目前 map 的第 N round 結束後才進入 map-vote；map-vote resolved 後開始下一個 map cycle，round 回到 1/N 並套用 selected map。
- 保留 scores 累積，但 Phase 1.5 不定義整場 match-over/end condition。
- 將 playing 畫面改為 fullscreen gameplay-first layout，Canvas 佔主要 viewport，score、round、map、status、必要 action 改為 overlay 或邊角 HUD，不再使用固定上半部區塊壓縮遊戲畫面。
- pre-match setup 與 map-vote 使用 overlay/modal 方式呈現在 fullscreen shell 上。
- 更新 serializable contracts 與 tests，避免 totalRounds 命名誤導 Phase 2 Socket.IO contract。
- 更新 roadmap handoff delta，要求完成後同步記錄 Phase 1.5 delivered state 與 Phase 2 dependency context。

## Non-Goals

- 不新增 Node.js、Socket.IO、rooms、server-authoritative loop、database maps、map editor、touch controls、AI 或 deployment。
- 不定義整場 match-over 條件、固定 map cycle 數、BO-N、first-to-N 或 tournament scoring。
- 不改變目前兩位本機 keyboard players 的控制方式。
- 不把 map vote tie-breaker 放進 React render path 或 update loop；它仍必須可注入或可控制以利測試。

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `frontend-game`: 修正 Phase 1.5 local frontend 的 rounds-per-map map cycle lifecycle、fullscreen gameplay-first layout、overlay setup/vote UI、serializable contracts，以及 verification expectations。
- `tank-game-roadmap`: 更新 Phase 1.5 delivered/handoff 語意與 Phase 2 dependency context，讓下一階段沿用正確的 match config、map definition、map vote、lifecycle contracts。

## Impact

- Affected specs: frontend-game, tank-game-roadmap
- Affected code:
  - Modified: src/App.tsx, src/styles.css, src/game/types.ts, src/game/constants.ts, src/game/defaultState.ts, src/game/update.ts, src/game/match.ts, src/game/render.ts, src/game/__tests__/matchFlow.test.ts, src/game/__tests__/update.test.ts, src/game/__tests__/mapVoting.test.ts, src/game/__tests__/render.test.ts
  - New: none
  - Removed: none
