## Why

Phase 1.5 already created two local maps and post-map-cycle voting, but the first map cycle still starts on the default map. Players cannot see or choose the available maps before pressing Start, so the current setup flow does not satisfy the intended "two maps available for user choice" experience.

## What Changes

- Add a pre-match starting-map selection flow for the existing local map catalog.
- Show both available local maps, `training-yard` and `crossfire`, during pre-match setup before gameplay starts.
- Start the first map cycle at round 1 on the selected starting map.
- Preserve the existing post-map-cycle map voting behavior after each completed map cycle.
- Keep `MapDefinition` as the local serializable map contract for future storage or Socket.IO handoff.

## Non-Goals

- Do not add database storage, remote map loading, or a map editor in Phase 1.6.
- Do not add more than the existing two local maps as part of this change.
- Do not change map-vote resolution rules, tie-breaker behavior, or future multiplayer-shaped vote data.
- Do not start Phase 2 Socket.IO work.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `tank-game-roadmap`: Add Phase 1.6 pre-match map selection requirements and update Phase 2 handoff to include selected starting map setup state.

## Impact

- Affected specs: tank-game-roadmap
- Affected code:
  - New: none
  - Modified:
    - src/App.tsx
    - src/game/match.ts
    - src/game/defaultState.ts
    - src/game/__tests__/matchFlow.test.ts
    - src/game/__tests__/mapVoting.test.ts
  - Removed: none
