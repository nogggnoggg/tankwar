## Why

TankWar roadmap Phase 1 needs a local, inspectable frontend game foundation before adding networking. This change creates the React, TypeScript, Canvas, and local game-state architecture that later phases can reuse for Socket.IO input and state synchronization.

## What Changes

- Create a local Vite React TypeScript application that can run in the browser for development and build as a static frontend.
- Implement a keyboard-controlled local 1v1 tank game rendered on HTML Canvas.
- Define stable TypeScript contracts for PlayerInput and GameState so later networking phases can serialize inputs and consume game state without reshaping the frontend model.
- Separate game responsibilities into input collection, state initialization, update loop, collision handling, and rendering modules.
- Add local gameplay rules for tank movement, aiming, firing, projectile travel, obstacle collision, tank hits, score tracking, round reset, and match completion.
- Create the frontend-game capability spec describing the current local frontend behavior delivered by this phase.

## Capabilities

### New Capabilities

- frontend-game: Covers the local React/Vite browser game, Canvas rendering, keyboard input, local game-state contracts, deterministic update behavior, collision rules, and local 1v1 match flow.

### Modified Capabilities

(none)

## Impact

- Affected specs: frontend-game will be created; tank-game-roadmap Phase 1 is the source roadmap context and is not modified by this change.
- Affected code:
  - New: package.json, package-lock.json, index.html, vite.config.ts, tsconfig.json, tsconfig.node.json, src/main.tsx, src/App.tsx, src/styles.css, src/game/types.ts, src/game/constants.ts, src/game/defaultState.ts, src/game/input.ts, src/game/update.ts, src/game/collision.ts, src/game/render.ts, src/game/__tests__/update.test.ts
  - Modified: .gitignore
  - Removed: none
