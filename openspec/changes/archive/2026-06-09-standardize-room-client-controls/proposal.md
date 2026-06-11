## Problem

Phase 3 room mode currently treats the assigned player slot as the keyboard profile. In two browser pages, the client assigned to `p2` uses Arrow keys and Enter, but remote room play should let every browser use the same local controls: WASD and Space.

## Root Cause

The frontend input sampler already supports same-window local two-player controls by producing separate `p1` and `p2` inputs. Room mode reuses `sampledInputs[assignedPlayerId]`, so the `p2` room client inherits the local-only Arrow key profile instead of sending one local room-client input for its server-assigned slot.

## Proposed Solution

- Keep local-only same-window gameplay unchanged: `p1` uses WASD and Space, `p2` uses Arrow keys and Enter.
- Add or expose a room-client input sampling path that always maps WASD and Space to one `PlayerInput` value, regardless of assigned room slot.
- Update the room-mode animation frame path so it sends the room-client input through the existing `client:player-input` event for the socket's assigned server slot.
- Update `room-game-loop` so the current Phase 3 spec explicitly says room clients use WASD and Space regardless of `p1` or `p2` assignment.
- Update `tank-game-roadmap` so the development history records this Phase 3 corrective refinement and future phase handoff inherits the corrected control contract.

## Non-Goals

- Do not create a new current spec capability for room controls; this correction belongs in the existing `room-game-loop` capability and the roadmap history.
- Do not change server room slot assignment, Socket.IO event names, or `PlayerInput` payload shape.
- Do not remove the local-only same-window Arrow key and Enter controls for player two.
- Do not add configurable key binding UI in this change.

## Success Criteria

- A client assigned to `p2` in room mode can move, turn, and fire using WASD and Space.
- Same-window local-only gameplay still supports both local keyboard profiles: `p1` with WASD and Space, `p2` with Arrow keys and Enter.
- Specs distinguish local same-window controls from remote room-client controls.
- The roadmap timeline and Phase 3 summary record that this was a post-Phase-3 correction discovered during two-page manual testing.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `room-game-loop`: Clarify browser room mode input mapping so each room client uses WASD and Space independent of assigned player slot.
- `tank-game-roadmap`: Record the corrective Phase 3 control refinement and scope local dual-keyboard controls to local-only same-window play.

## Impact

- Affected code:
  - Modified: src/game/input.ts
  - Modified: src/App.tsx
  - Modified: src/game/__tests__/input.test.ts
  - Modified: openspec/specs/room-game-loop/spec.md
  - Modified: openspec/specs/tank-game-roadmap/spec.md
  - New: none
  - Removed: none
