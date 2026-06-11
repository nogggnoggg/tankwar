## Context

Phase 4 now has working lobby, room creation, room list, room staging, ready gate, exit, kick, and notifications. The current served UI still renders those controls as an absolute-positioned lobby overlay while the canvas, HUD, local setup panel, and diagnostics remain visible underneath. This creates competing player flows on one screen and makes the lobby feel like a debug widget.

The server already retains up to 50 recent lobby chat messages in `recentChatMessages`, but the frontend renders only the last three messages in a compact overlay. The UX problem is therefore primarily frontend screen structure and presentation, not a missing realtime chat contract.

## Goals / Non-Goals

**Goals:**

- Make the multiplayer lobby the default first screen for the served app.
- Present lobby and room staging as independent player screens, not playfield overlays.
- Give lobby chat a dedicated scrollable panel that renders the existing server-provided recent chat history beyond three messages.
- Keep local-only practice available through a secondary entry from the lobby-first shell.
- Hide diagnostics, test message sending, and direct 1v1 joining from normal player flow while retaining them for debug sessions.
- Update roadmap/specs so Phase 5 depends on verified independent lobby and staging screens.

**Non-Goals:**

- No Phase 5 4-6 gameplay start, spectator mode, hit-player spectating, or match records.
- No Socket.IO event name, payload, or server room lifecycle changes.
- No durable accounts, durable display names, or persistent chat storage.
- No room-specific chat; this change keeps lobby chat as the shared chat surface.

## Decisions

### Introduce Explicit App Screen State

Use a frontend-only app screen state to decide which top-level player surface is rendered. The normal entry screen is lobby. Staging appears when `lobbyClientState.stagingState` exists. Local practice appears only after the player chooses the local play action.

Alternative considered: keep every surface mounted and rely on CSS z-index. That preserves the current source of UX interference and makes future Phase 5 gameplay harder to separate from lobby preparation.

### Keep Realtime Contracts Stable

Do not add Socket.IO events or backend state for this change. The lobby screen continues to consume `ServerLobbyStatePayload`, `ServerRoomStagingStatePayload`, kicked/closed/error notifications, and existing room commands. Chat continues to use `recentChatMessages`; frontend rendering changes from a three-message preview to a larger scrollable history.

Alternative considered: add a separate paginated chat endpoint. The current in-memory 50-message history is enough for this Phase 4 UX correction and avoids persistence scope.

### Make Diagnostics Debug-Only

Move the current diagnostics controls behind a debug-only panel that appears when the URL query includes `debug=1`. Default player sessions must not show diagnostic socket count controls, test message controls, or direct 1v1 room join.

Alternative considered: fully remove diagnostics UI. Keeping it debug-only preserves manual verification tools for earlier phases while removing the confusing player-facing entry path.

### Use Rooms Plus Chat Layout

Use a full-page lobby layout with room creation and open room list as the primary work area and chat as a dedicated side panel on desktop. On narrow screens, stack the same sections with chat remaining scrollable and usable.

Alternative considered: single-column layout for every viewport. That is simpler but wastes desktop space and does not solve the user's core complaint that chat is too cramped.

## Implementation Contract

Behavior:

- Loading the served app at the default URL displays the multiplayer lobby as the first screen. The playfield canvas and local match setup are not visible behind the lobby.
- The lobby screen contains player name input, connection status, player and room counts, Create Room controls, capacity options 4/5/6, open room list, lobby notifications, a Local Practice action, and lobby chat.
- Creating or joining a lobby room transitions the player to a full-page staging screen. The staging screen displays room identity, status, capacity, visible empty slots up to capacity, participant display names, hoster marker, ready/waiting states, Ready, Exit Room, and hoster-only Kick for eligible non-ready participants.
- Leaving a room, being kicked, or receiving room closed returns the player to the lobby screen and shows the relevant notification.
- Chat renders the server-provided recent chat history in order, not just the last three messages. The list scrolls when it exceeds the available panel height, and the message composer remains usable.
- Local Practice transitions to the existing local game setup and gameplay flow without changing local game rules.
- The debug panel appears only when the URL query string contains `debug=1`; it contains the existing diagnostics/test-message/direct-1v1 controls and remains hidden otherwise.

Interface and data shape:

- No public Socket.IO interface changes.
- No server data model changes.
- Frontend introduces an internal app screen state. Acceptable state names are `lobby`, `local`, and a derived `staging` view from `lobbyClientState.stagingState`.
- Existing `LobbyClientState` remains the source of truth for lobby connection, lobby state, staging state, kicked/closed notifications, and lobby errors.

Acceptance criteria:

- Browser smoke on the served app verifies the default lobby screen, independent staging screen, expanded chat display, default-hidden diagnostics, and debug-visible diagnostics with `?debug=1`.
- Multi-client lobby/staging tests continue to verify server behavior for profile, chat, room creation, join, ready gate, kick, exit, and close.
- Build verification confirms TypeScript and Vite bundling.
- Spectra analyzer reports no Critical or Warning findings, and updated artifacts/specs contain no mojibake or placeholder patterns.

Scope boundaries:

- In scope: frontend view state, frontend markup, CSS layout, browser smoke assertions, roadmap/spec updates, and test updates needed for the new player surfaces.
- Out of scope: multiplayer gameplay start from ready-to-start, spectator behavior, persistent records, auth, server event contract changes, and durable chat storage.

## Risks / Trade-offs

- [Risk] Splitting screens can accidentally unmount sockets or reset lobby state. -> Mitigation: keep lobby client ownership at the app shell level and use screen state only for rendering surfaces.
- [Risk] Local practice could become hard to discover after lobby-first entry. -> Mitigation: include a clear Local Practice action on the lobby screen and verify it opens the existing local setup.
- [Risk] Hidden diagnostics can make manual testing less obvious. -> Mitigation: document and verify the `debug=1` URL flag in the proposal tasks.
- [Risk] Expanded chat can crowd mobile layouts. -> Mitigation: require scrollable chat and stacked narrow-screen layout verification.

## Migration Plan

Implement as a frontend-only UX correction with no data migration. If the new layout fails verification, rollback is limited to reverting the frontend screen/layout changes because server contracts remain unchanged.

## Open Questions

None. The discussion selected lobby-first entry, rooms-plus-chat layout, and debug-only diagnostics.
