## Context

The current deployed baseline is Phase 7: a Zeabur MVP with production build/start, `/data` persistent match-record storage, public health and Socket.IO checks, and browser validation. The validated volume-backed service URL at archive time is `https://tankwar-persistent.zeabur.app`, while `https://tankwar.zeabur.app` still points at the older direct-deploy service without the persistent volume.

The current Roadmap also records public validation residue in the lobby: room `Persistent Vertical 178134569453` and player `Persist A`. Existing room and lobby specs already require cleanup for explicit leave, browser lifecycle disconnect, Socket.IO fallback disconnect, hoster exit, pending-player leave, spectator leave, and empty gameplay room removal. This change turns those contracts into a production-hardening pass and closes the URL ambiguity.

## Goals / Non-Goals

**Goals:**

- Make `https://tankwar.zeabur.app` the canonical player-facing URL for the volume-backed service.
- Remove or disable the legacy non-volume public entry point.
- Clear current public stale room/player residue and prevent equivalent residue after explicit Lobby return, host leave, browser close, disconnect timeout, pending-player leave, and spectator leave.
- Keep cleanup idempotent so repeated leave and disconnect handling cannot produce duplicate state or stale records.
- Update `docs/deployment/zeabur.md`, `CLAUDE.md`, and `openspec/specs/tank-game-roadmap/spec.md` during apply/archive.

**Non-Goals:**

- No account system, durable player identity, or persistent lobby rooms.
- No database migration for match records.
- No Redis, Socket.IO adapter, multi-instance room state, or scaling work.
- No custom domain registration or marketplace domain purchase.
- No map package, gameplay physics, scoring, or match-record schema changes unless required by cleanup tests.

## Decisions

### Canonical URL Moves To Volume-Backed Service

Bind or move the `tankwar.zeabur.app` public domain to the volume-backed service that has `/data` mounted and `MATCH_RECORDS_FILE=/data/match-records.json`. The preferred outcome is one player-facing URL: `https://tankwar.zeabur.app`. The `tankwar-persistent` service URL can remain as a transitional service URL only if Zeabur keeps it automatically.

Alternative considered: keep the `tankwar-persistent` URL as the canonical player URL and document the old URL as legacy. That preserves ambiguity and leaves the most intuitive URL pointing at the wrong service, so it is rejected.

### Legacy Service Is Disabled Or Public Domain Is Removed

After the canonical URL points at the volume-backed service, the direct-deploy non-volume service must no longer be a player entry point. The preferred action is service deletion when Zeabur confirms the service id and the volume-backed service is healthy. If deletion is not available or too risky in the current Zeabur tool surface, remove its public domain or stop the service and record the exact verified action in the docs.

Alternative considered: leave the legacy service live but add documentation warnings. That keeps a public trap for users and testers, so it is rejected.

### Cleanup Uses A Single Idempotent Server Path

Explicit Lobby return, room leave, disconnect, and timeout cleanup must converge on the same server-side role cleanup path. A cleanup invocation identifies the socket's current role in a room or staging record, removes exactly that role record, clears associated lobby presence, updates active roster thresholds, clears New Session state when active players change, broadcasts the resulting state, and deletes the room when no active players, pending players, or spectators remain.

Alternative considered: add special-case cleanup for the stale production room name. That only removes the current residue and leaves the underlying failure path open, so it is rejected except as a one-time operational cleanup after the general cleanup path exists.

### Frontend Lobby Return Clears Room Mode Before Reconnect Paths

The visible Lobby action must clear local room-mode state for active players, pending players, and spectators after it sends `client:leave-room` when connected. The browser must not keep stale staging, pending-player, spectator, match-ended, or abandoned controls while the lobby socket reconnects or receives its next lobby-state payload. Server state remains authoritative, but the local UI must leave room mode immediately for the initiating browser.

Alternative considered: wait for a server acknowledgement before clearing local state. That can strand the user in stale room UI during network loss, so the initiating browser must clear room UI immediately while server cleanup proceeds best-effort through the existing socket or timeout fallback.

### Roadmap Is Updated During Apply And Archive

The implementation must update the active Roadmap current spec as part of apply, not only the change delta. The update records the completed canonical URL, legacy service action, public residue cleanup, and any remaining boundary. Archive then preserves the same handoff in the archived change.

Alternative considered: leave Roadmap sync to a later archive-only step. The user explicitly requested the Roadmap update requirement in this proposal, so apply tasks include it.

## Implementation Contract

**Behavior:**

- Opening `https://tankwar.zeabur.app` loads the volume-backed TankWar deployment.
- Health check on the canonical URL returns `ok: true` and a numeric connected-client count.
- The public Socket.IO smoke script connects through the canonical URL and receives welcome, client-count, and match-record state payloads.
- A fresh public lobby shows no `Persistent Vertical 178134569453`, no `Persist A`, and no equivalent stale validation room/player after cleanup.
- Leaving a gameplay room through the visible Lobby action returns that browser to the full lobby without stale room-mode controls.
- Active host leave after gameplay start follows active player semantics, not staging hoster-close semantics.
- Pending-player and spectator leave or disconnect remove only that pending/spectator record and do not mutate active players, scores, ready state, map votes, or match records.
- Empty gameplay rooms are removed from both the room registry and lobby room list.

**Interfaces and data shapes:**

- Existing `client:leave-room`, Socket.IO `disconnect`, lobby-state, room-state, room-joined, room-error, and match-ended contracts remain the public interfaces.
- No new client event names are required unless the implementation discovers that an acknowledgement is already present locally and can be reused without changing the contract.
- `MATCH_RECORDS_FILE=/data/match-records.json` remains the persistence contract for the canonical deployment.

**Failure modes:**

- If a browser closes without delivering `pagehide` or `beforeunload`, Socket.IO disconnect or heartbeat timeout cleanup must remove that socket's lobby/room role.
- If a leave and disconnect are both processed for the same socket, cleanup must be idempotent and leave no duplicate broadcast state.
- If Zeabur cannot delete the legacy service during apply, the implementer must remove its public domain or stop the service and document the verified alternative.

**Acceptance criteria:**

- Automated tests cover lobby return cleanup, active host leave semantics, disconnect fallback cleanup, pending-player cleanup, spectator cleanup, and empty room deletion.
- `npm test` and `npm run build` pass before deployment operations.
- `node scripts/zeabur-smoke.mjs https://tankwar.zeabur.app` passes after canonical URL binding.
- Browser validation on `https://tankwar.zeabur.app` confirms lobby, staging, gameplay, match completion, Recent Results, Lobby return, and no stale residue.
- `docs/deployment/zeabur.md`, `CLAUDE.md`, and `openspec/specs/tank-game-roadmap/spec.md` record the final canonical URL and legacy service outcome.

**Scope boundaries:**

- In scope: Zeabur URL/domain binding, legacy service public entry cleanup, current public residue cleanup, server room/lobby cleanup hardening, browser room-mode clearing, docs and Roadmap updates.
- Out of scope: new auth, database-backed records, custom purchased domains, Redis/adapter scaling, multi-instance room state, gameplay feature changes, map editor or marketplace behavior.

## Risks / Trade-offs

- [Risk] Zeabur service deletion or domain movement can interrupt the public URL. -> Mitigation: verify the volume-backed service health before movement, run smoke checks immediately after, and keep the service URL available during validation.
- [Risk] Browser close behavior differs between browsers and cannot always deliver lifecycle events. -> Mitigation: rely on server-side Socket.IO disconnect and timeout as the authoritative fallback.
- [Risk] Idempotent cleanup can accidentally remove active room state when a stale socket is processed twice. -> Mitigation: cleanup must remove by socket identity and role record, then recompute room state from remaining active/pending/spectator records.
- [Risk] Public stale residue might be in a live service instance rather than source state. -> Mitigation: perform source cleanup hardening first, then restart or clear the public service state and verify the lobby from a fresh browser session.
