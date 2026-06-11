## Context

目前 room gameplay 已經是 server-authoritative：active players 送 input、ready、map vote，server 產生 `server:room-state` 並讓 browser 依照 server `GameState` render。Bug 來自 `New Session` 仍使用 local-only reset path，按下按鈕的 browser 會清掉 room client state、斷開 room socket，並切到 local screen。這會讓單一玩家脫離同一個 multiplayer room，其他 active players 繼續留在原 server room。

這個 change 的需求已確認為：room mode 的 New Session 只需要目前 active players 全員同意；pending players 與 spectators 不參與同意門檻，也不能重置 room session。

## Goals / Non-Goals

**Goals:**

- Room mode 的 `New Session` 改成 server-mediated consensus flow。
- 任何目前 active player 可以提出 New Session request，提出者自動算作 agree。
- 只有 request 建立當下的 active players 需要 agree；pending players 與 spectators 不計入門檻。
- 所有 required active players agree 後，server 在同一個 room 內統一重建 `GameState` 並 broadcast 給所有 room clients。
- Local Practice 保留既有立即重置的 `New Session` 行為。

**Non-Goals:**

- 不新增 durable room persistence、account identity、match records 寫入，Phase 6 仍另外處理。
- 不新增 New Session 的 map picker 或 rounds-per-map picker；room restart 使用既有 room setup snapshot。
- 不新增 veto、取消 request、倒數計時或 timeout UX。
- 不改變現有 next-round ready、map-vote、pending-player promotion、spectator safety 的基本規則。

## Decisions

### Use Room Event Contract For New Session Consensus

新增兩個 client-to-server room events：`client:new-session-request` 與 `client:new-session-agree`。兩者 payload 都只需要 `roomId`，因為 restart 使用 server 已接受的 room setup snapshot，不從單一 client 接收新的 map 或 rounds 設定。

Rejected alternative: reuse `client:room-ready`。這會混淆「下一回合 ready」與「整場 session restart agree」，也會讓 UI 無法清楚顯示誰是在同意 New Session。

### Expose Consensus State Through Room State

`ServerRoomStatePayload` 新增 `newSessionRequest: RoomNewSessionRequestSnapshot | null`。snapshot 包含 `requestedByPlayerId`、`requestedByClientId`、`requestedAt`、`requiredPlayerIds`、`agreedPlayerIds`。Browser 不需要額外訂閱 server event，只要照既有 `server:room-state` 更新 UI。

Rejected alternative: add a separate `server:new-session-requested` event。這會讓 room state 分裂成兩個同步來源，容易在 reconnect 或 late join 時漏掉 pending request。

### Track Consensus Against Request-Time Active Players

server 在 request 建立時把目前 active player ids 複製成 `requiredPlayerIds`，並把 requester 加進 `agreedPlayerIds`。只有這個 required set 全部同意才完成 consensus。pending players 與 spectators 的 request/agree 不改變 state，server 回 `server:room-error`。

Rejected alternative: dynamic voter set。若 pending players 在等待期間被 promotion，或 active roster 因 round transition 改變，dynamic voter set 會讓同意門檻在玩家眼前變動。request-time snapshot 較可預期。

### Reset Existing Room GameState Only After Consensus Completes

consensus 完成後，server 仍保留同一個 room id、active room membership、spectators、capacity 和 setup。server 清除 match-ended payload、ready ids、latest inputs，使用既有 setup 的 `roundsPerMap` 與 `selectedStartingMapId` 建立新的 `GameState`，再 broadcast 一份共同的新 room state。若 room 當下有 pending reservations，restart 視為新的 active boundary，沿用既有 pending promotion helper，把 pending players 依 reserved id 併入新的 active roster。

Rejected alternative: disconnect all clients back to staging。這會把 bug fix 擴大成 room lifecycle redesign，也會重複 Phase 4 staging ready gate 的責任。

### Keep Local Practice Reset Separate From Room Mode

前端 `New Session` button 在 local-only flow 仍呼叫原本 local reset。當 `roomModeActive` 時，button 改送 room client request/agree，不呼叫 `lobbyClient.leaveRoom()`、`roomClient.disconnect()` 或 `setAppScreen("local")`。

Rejected alternative: hide `New Session` entirely in room mode。這能避免 bug，但不滿足玩家在 multiplayer room 內重新開始 session 的需求。

## Implementation Contract

Behavior:

- Local Practice：`New Session` 立即重置本地 pre-match session，維持既有行為。
- Room mode：沒有 pending request 時，active player 按 `New Session` 送出 `client:new-session-request`，server 建立 request 並把 requester 算入 agreed set。
- Room mode：有 pending request 時，尚未同意的 required active player 按 action 送出 `client:new-session-agree`。
- Room mode：在 `requiredPlayerIds` 全部出現在 `agreedPlayerIds` 前，server MUST NOT 重建 room `GameState`，browser MUST NOT leave room 或切到 local-only screen。
- Consensus 完成時，server MUST broadcast 同一份新 `ServerRoomStatePayload` 給該 room 的 active players、pending players、spectators；active browser render 同一份 restarted `GameState`。

Interface / data shape:

- `REALTIME_EVENTS.CLIENT_NEW_SESSION_REQUEST = "client:new-session-request"`。
- `REALTIME_EVENTS.CLIENT_NEW_SESSION_AGREE = "client:new-session-agree"`。
- `ClientNewSessionRequestPayload` shape: `{ roomId: string }`。
- `ClientNewSessionAgreePayload` shape: `{ roomId: string }`。
- `RoomNewSessionRequestSnapshot` shape: `{ requestedByPlayerId: PlayerId; requestedByClientId: string; requestedAt: string; requiredPlayerIds: PlayerId[]; agreedPlayerIds: PlayerId[] }`。
- `ServerRoomStatePayload` includes `newSessionRequest: RoomNewSessionRequestSnapshot | null`。
- `RoomClient` exposes `requestNewSession()` and `agreeNewSession()` methods that no-op unless connected, joined, role is `player`, and room has not ended.

Failure modes:

- Pending-player, spectator, disconnected socket, or unknown room attempts MUST NOT mutate room state.
- Invalid new-session request/agree attempts SHOULD surface `server:room-error` with an existing room error code and a specific message naming active-player authority.
- If room status is `ended` or `abandoned`, new-session request/agree MUST NOT restart gameplay.

Acceptance criteria:

- Server tests cover two active players where p1 requests, state remains unchanged until p2 agrees, then both clients receive the restarted room state.
- Server tests cover three or four active players where all current active players are required before restart.
- Server tests cover pending players and spectators attempting request/agree without changing `newSessionRequest`, `GameState`, scores, ready state, map votes, or match result.
- Client unit tests cover `RoomClient.requestNewSession()` and `RoomClient.agreeNewSession()` event emission and no-op behavior for pending-player/spectator states.
- Browser-facing code keeps room mode on the multiplayer screen while request is pending and shows consensus state without overlapping roster, pending, spectator, canvas, or round/map controls.
- `npm test`, `npm run build`, `spectra analyze fix-room-new-session-active-player-consensus --json`, and `spectra validate fix-room-new-session-active-player-consensus` pass before archive.

Scope boundaries:

- In scope: shared event contracts, in-memory room server state, room client wrapper, room mode UI, automated tests, and Spectra specs for this bug fix.
- Out of scope: database persistence, online deployment, auth, room invitation features, new map selection UX, and general lobby redesign.

## Risks / Trade-offs

- [Risk] Request-time required player snapshot can become stale if the room abandons or ends before all agrees arrive. → Mitigation: request/agree is inert for ended or abandoned rooms; disconnect cleanup and existing abandoned flow remain authoritative.
- [Risk] Reusing room setup means New Session does not pick a different starting map. → Mitigation: keep this bug fix narrow; existing map-vote remains the multiplayer map-change mechanism.
- [Risk] UI can become confusing if `New Session` and round-over `Ready` are both visible. → Mitigation: label the room-mode action as request/agree state and keep it separate from round ready controls.
