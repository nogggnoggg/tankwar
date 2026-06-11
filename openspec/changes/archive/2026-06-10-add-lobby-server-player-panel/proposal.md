## Why

The current Lobby rooms area is too wide, the open room list leaves large empty space, and players cannot quickly see who is still in the lobby versus who has entered a room. This weakens the lobby as the primary multiplayer entry screen, especially when multiple players are split across lobby and staging states.

## What Changes

- Adjust the Lobby screen to a three-panel information layout: a narrower rooms area, a middle Server Players panel, and the existing Lobby Chat panel.
- Add a Server Players panel that shows the total connected lobby players, the number still in Lobby, the number already in a room or staging page, and a player list.
- Color player names by status: players still in Lobby use the default white treatment, while players with `inRoomId !== null` use a non-white accent color. Phase 4 treats that colored state as room or staging presence, not active 4-6 player gameplay.
- Make Open Rooms render as compact scan-friendly rows instead of large vertically stretched cards.
- Correct the roadmap Phase 4 status language so archived `separate-lobby-screen-ux` work is no longer described as active, and this change becomes the current active Phase 4 UX refinement.

## Non-Goals

- Do not add Phase 5 4/5/6-player gameplay, active match state, spectator mode, hit-player spectating, or match records.
- Do not add new backend socket events or durable player storage; the Server Players panel uses the existing lobby state `players` and `inRoomId` data.
- Do not change room capacity rules, ready gate behavior, kick behavior, Exit Room behavior, or room closed notifications.
- Do not define colored names as true active gameplay status; Phase 4 colored names only mean the player is in a room or staging page.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `lobby-room-staging`: Lobby screen must include a server player presence panel, state-colored player names, a narrower rooms area, and a compact open-room list while preserving existing lobby, chat, and staging behavior.
- `tank-game-roadmap`: Phase 4 roadmap status must track this new UX refinement as active work and clear stale wording that describes already archived corrective work as active.

## Impact

- Affected specs: lobby-room-staging, tank-game-roadmap
- Affected code:
  - Modified: src/App.tsx, src/styles.css
  - New: none
  - Removed: none
