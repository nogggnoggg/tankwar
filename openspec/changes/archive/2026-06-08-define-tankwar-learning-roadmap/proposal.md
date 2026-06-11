## Why

TankWar is intended to teach frontend, backend, database, and realtime architecture through staged development, not only to complete a game MVP. Without a long-lived roadmap spec, later proposals would lose reliable handoff context after earlier changes are archived.

## What Changes

- Add the `tank-game-roadmap` capability to define staged proposal sequencing, learning focus, phase handoff, and completion standards for TankWar.
- Establish the Proposal 1 through Proposal 5 governance model so later changes reference the roadmap instead of archived proposals as their primary context.
- Define where completed phase outcomes are captured so Spectra's current truth lives under `openspec/specs/`, not in the PRD or archive.

## Non-Goals

- Do not implement React, Vite, Canvas, Node.js, Socket.IO, database, or Zeabur behavior.
- Do not create detailed runtime domain specs yet; those will be created by later phase proposals.
- Do not rewrite the PRD into a complete product spec; the PRD remains product-direction source material, while the roadmap governs staged development.

## Capabilities

### New Capabilities

- `tank-game-roadmap`: Covers the long-lived development roadmap, learning phases, proposal sequencing, phase handoff requirements, and completion criteria for the TankWar project.

### Modified Capabilities

(none)

## Impact

- Affected specs: tank-game-roadmap
- Affected code:
  - New: openspec/specs/tank-game-roadmap/spec.md
  - Modified: none
  - Removed: none
