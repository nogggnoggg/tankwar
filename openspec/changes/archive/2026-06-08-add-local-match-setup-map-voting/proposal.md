## Why

TankWar roadmap Phase 1.5 must add local match setup and map voting before Socket.IO work begins, because Phase 2 will transport stable match config, map definition, and map vote contracts rather than inventing those shapes during networking. The current Phase 1 game starts immediately on one hard-coded map and ends by first-to-three scoring, which does not support fixed-round matches or per-round map choice.

## What Changes

- Add a local pre-match setup flow where players choose a fixed total round count before simulation starts.
- Change local match completion from first-to-three points to fixed N rounds, with supported round counts chosen from odd local options so the current two-player game has a clear winner after the final scored round.
- Add a map catalog that converts the existing map into the first local map and adds a second local test map for voting.
- Add serializable match setup and map voting contracts such as MatchConfig, MapDefinition, MapVoteState, and MapId.
- Add round lifecycle states that can represent pre-match setup, playing, round-over, map-vote, and match-over.
- Add a local map voting flow after each non-final round: each player votes for the next map, highest vote wins, and tied highest maps are resolved by an injected or otherwise controllable random tie-breaker.
- Keep map voting data structures expandable beyond two players by avoiding p1/p2-specific vote fields.
- Update local UI so match setup, round-over summary, map voting, current map identity, score, round progress, and match winner are visible and usable without a backend.

## Non-Goals

- Do not add Node.js, Express, Socket.IO, rooms, server-authoritative state, persistence, deployment, AI, mobile touch controls, or database-backed maps in this change.
- Do not implement a best-of-N or first-to-N scoring model; this change uses fixed total rounds.
- Do not add map editing tools or user-generated maps.
- Do not add online multiplayer player counts; vote contracts must remain future-ready, but the runnable local game remains two-player keyboard play.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `frontend-game`: Add local match setup, fixed-round match lifecycle, map catalog, per-round map voting, and serializable contracts for future Socket.IO handoff.

## Impact

- Affected specs: frontend-game
- Affected code:
  - New: `src/game/maps.ts`, `src/game/mapVoting.ts`, `src/game/match.ts`, `src/game/__tests__/mapVoting.test.ts`, `src/game/__tests__/matchFlow.test.ts`
  - Modified: `src/App.tsx`, `src/styles.css`, `src/game/types.ts`, `src/game/constants.ts`, `src/game/defaultState.ts`, `src/game/update.ts`, `src/game/render.ts`, `src/game/__tests__/update.test.ts`, `src/game/__tests__/render.test.ts`
  - Removed: none
