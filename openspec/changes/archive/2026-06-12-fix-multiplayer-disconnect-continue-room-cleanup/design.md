## Context

目前多人房間已經支援 partial start、pending-player、spectator、New Session consensus，以及 Lobby 按鈕回大廳。上一個修正把二人局 active player 離開後的 frozen state 改成 abandoned，但該語意套到三至六人局時會過度終止遊戲。使用者現在確認新的規則是：只要 active players 仍至少有兩人，遊戲必須繼續。

現有程式碼也有兩個狀態來源：room game loop 擁有 authoritative GameState 與 active/pending/spectator membership；lobby manager 擁有 lobby room list 與 Lobby player presence。這次修正必須讓這兩者在 leave/disconnect/empty cleanup 後保持一致。

## Goals / Non-Goals

**Goals:**

- 三至六人局中 active player leave/disconnect 後，剩餘 active players 至少兩人時繼續同一場 server-authoritative gameplay。
- Active roster 縮小後，ready、map vote、New Session consensus、match result 都只等待仍連線且仍在 active roster 的玩家。
- 剩餘 active players 少於兩人時，不讓房間繼續成為有效對戰；剩餘 client 必須能按 Lobby 回大廳。
- Gameplay room 無 active players、pending players、spectators 後，lobby room list 必須移除該 room。
- 保留 pending-player 與 spectator leave/disconnect 不影響 active gameplay 的現有語意。

**Non-Goals:**

- 不加入 AI bot、自動補位、重新配對或 host migration。
- 不改 Local Practice 的二人本機流程。
- 不新增 durable match persistence；Phase 6 的 match records 仍是後續工作。
- 不把已離開玩家保留為 match result participant；本次規則以剩餘 active roster 作為後續 match result 來源。

## Decisions

### Continue gameplay when active roster remains playable

Active player leave/disconnect SHALL remove that player from the active roster, release the socket-owned slot, remove the tank from the authoritative GameState, clear latest input for that player, and continue the room loop when at least two active players remain.

Rationale: 三人以上的局只少一人時仍有有效對戰。把所有 active leave 都視為 abandoned 會讓三至六人局退化成二人局規則。

Alternative considered: keep the player slot disconnected but still part of the roster. Rejected because round-over ready, map vote, and New Session consensus would continue waiting for a player who cannot answer.

### Recalculate room thresholds from current active roster

After an active player leaves, the room SHALL recalculate all active-player thresholds from the current active roster. This includes round-over ready requirements, map-vote required voters, New Session required players, and final match result participants/finalScores. Any active New Session request SHALL be cleared when an active player leaves because its required set was computed before the roster changed.

Rationale: The main frozen state is caused by stale thresholds waiting for departed players.

Alternative considered: keep prior thresholds and auto-agree or auto-vote for departed players. Rejected because it silently mutates gameplay decisions for absent users.

### End or abandon only when fewer than two active players remain

When active leave/disconnect leaves fewer than two active players, the room SHALL stop authoritative tick advancement and move to a terminal non-playable state visible to remaining room clients, or clean up immediately if no room clients remain. Remaining clients must still receive enough state to use the Lobby action.

Rationale: A one-player room is not a valid multiplayer match, but the remaining browser must not be trapped.

Alternative considered: allow one remaining player to continue and win by default. Rejected because it changes score and match result semantics without a real opponent.

### Synchronize gameplay occupancy into the lobby room list

The room manager SHALL notify the lobby manager whenever gameplay occupancy changes enough to affect the Lobby room list: active player removed, pending player removed, spectator removed, room becomes terminal, or room becomes empty. The lobby manager SHALL update joinedCount/pending occupancy from this authoritative gameplay state and SHALL remove the lobby room record when the gameplay room is empty.

Rationale: The lobby list is currently a separate mirror and can keep showing stale playing rooms after the gameplay room is empty.

Alternative considered: have the frontend hide stale rooms locally. Rejected because every lobby client would need to infer server truth and late join attempts could still hit stale server records.

### Keep leave and disconnect cleanup idempotent

Explicit client:leave-room and Socket.IO disconnect SHALL share the same role-based cleanup path. Repeated processing for the same client SHALL not remove another player, duplicate broadcasts, or re-create stale lobby room state.

Rationale: Browser page close can trigger both page lifecycle disconnect and server heartbeat timeout paths, and ordering is not guaranteed.

Alternative considered: treat explicit leave as a separate path from disconnect. Rejected because the previous bugs came from paths diverging between visible Lobby action and browser close.

## Implementation Contract

Behavior:

- In a 3-player playing room with active roster p1, p2, p3, if p2 leaves or disconnects, p1 and p3 continue receiving server:room-state with roomStatus playing. The authoritative GameState no longer includes p2 as an active tank, and subsequent input from p1 and p3 continues to move and fire.
- In a 4, 5, or 6-player room, the same continuation rule applies while the remaining active roster has at least two players.
- In a 2-player room, if one active player leaves or disconnects, the room becomes non-playable and remaining clients can use Lobby without stale controls.
- Pending-player and spectator leave/disconnect remove only that pending reservation or spectator record.
- When active, pending, and spectator membership all become empty, the gameplay room and corresponding lobby room record are removed. Lobby clients no longer receive that room in server:lobby-state.

Interface / data shape:

- Existing events remain in use: client:leave-room, server:room-state, server:lobby-state, server:room-joined, server:room-error.
- If LobbyRoomStatus is extended to include terminal room states, the room list MUST still prevent joins into non-playable terminal rooms. If terminal rooms are removed from the list instead, server:lobby-state MUST not contain empty terminal rooms.
- ServerRoomStatePayload.players MUST represent the current active roster after a player leaves. Departed active players MUST NOT remain as disconnected required voters.
- ServerMatchEndedPayload.participants and finalScores MUST be derived from the active roster that remains in the match at completion.

Failure modes:

- Duplicate leave/disconnect for the same client is intentionally silent after the first cleanup.
- Commands from a departed client after cleanup MUST be rejected or ignored as not-in-room.
- Late join to a removed empty room MUST receive room-not-found or create/join a fresh room through the normal flow; it MUST NOT inherit stale scores, pending players, or spectators.

Acceptance criteria:

- npm test passes with tests covering 3-player continuation after active disconnect, 4/5/6-player continuation boundaries, two-player non-playable fallback, pending/spectator cleanup preservation, and empty lobby room removal.
- npm run build passes after any shared event type updates.
- Manual served-browser verification can create a 3-player room, close one browser, observe the remaining two continue, then close or Lobby-return the remaining players and confirm the room disappears from Lobby.

Scope boundaries:

- In scope: server/rooms.ts room lifecycle, server/lobby.ts lobby mirror cleanup, shared event types, browser room/lobby state cleanup, tests for these paths.
- Out of scope: persistence, matchmaking, bots, account identity, deployment, and broad UI redesign.

## Risks / Trade-offs

- [Risk] Removing a player from GameState mid-round can leave round resolution in an inconsistent state if only one alive tank remains. → Mitigation: after roster shrink, run the same round-end eligibility logic used by normal hit elimination before broadcasting.
- [Risk] Lobby and room managers can diverge if only one side updates occupancy. → Mitigation: make room manager the source of truth for gameplay occupancy and push an explicit lifecycle update to lobby manager after each cleanup.
- [Risk] Match result semantics for departed players could surprise users. → Mitigation: this change explicitly excludes departed players from subsequent required voters and final match participants.
- [Risk] Existing two-player bug fix could regress. → Mitigation: keep an automated two-player leave/disconnect test that verifies non-playable fallback and visible Lobby return.
