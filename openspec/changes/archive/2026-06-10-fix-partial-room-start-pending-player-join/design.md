## Context

The previous Phase 5 work added variable player ids, multi-player game state, hit-player round spectating, late spectator joins, and ranked match results. The reported bugs expose a mismatch between that implementation/spec model and the intended room rule: capacity is a maximum, not a start threshold. A capacity 4 room with two ready participants must be able to start, while player three and player four can join later and enter the next round automatically.

The current served browser also uses separate lobby and room client paths. Server-started gameplay from lobby staging is emitted from the lobby participant sockets, so an implementation that only listens for room events on a separate room socket can appear stuck in staging even after the server starts gameplay. Non-hoster Exit Room also needs explicit local state cleanup so joined players are not left in stale staging UI.

The existing add-variable-player-rooms-spectators change is already done but not archived into every current spec path. This change must preserve the completed Phase 5 behavior that already exists: p1 through p6 support, hit-player round spectating, spectator-safe commands, and ranked multiplayer match-ended payloads. This change only corrects partial start, pending late joins before capacity is full, browser handoff, and non-hoster staging exit state.

## Goals / Non-Goals

**Goals:**

- Start a capacity 4, 5, or 6 room when at least two current participants are present and every current participant is ready.
- Treat capacity as the maximum number of active player slots, including already active slots plus pending reservations.
- Let late joiners enter pending-player state while the playing room still has open capacity, then automatically promote them at the next round or map-cycle start.
- Keep pure spectator state for joins after active slots plus pending reservations reach capacity.
- Make lobby-started gameplay reach the visible browser room UI.
- Clear stale staging state for non-hoster Exit Room and membership loss.
- Add automated verification for two-player partial start, pending promotion, over-capacity spectator joins, command gating, and non-hoster exit.

**Non-Goals:**

- No mid-round active insertion. Pending players only become active at a server-owned transition boundary.
- No bots, AI fill, teams, ranked matchmaking, durable accounts, reconnect/resume, or persistent room storage.
- No room capacity above 6 and no Local Practice behavior change.
- No database writes or match-record persistence; that remains Phase 6 scope.
- No spectator chat or spectator-to-player promotion after match end.

## Decisions

### Treat room capacity as a maximum player slot count

Decision: A staging room starts when participant count is at least 2 and every current participant is ready. The room capacity remains the maximum active player slots that can exist across the match.

Rationale: This matches the intended play flow: two players can begin a capacity 4 room, then later players can join the next round. It also keeps the 4/5/6 room creation UI meaningful as a maximum-size choice.

Rejected alternatives: Keeping the full-capacity ready gate was rejected because it is the direct cause of the two-player capacity 4 start bug. Adding a separate minimum-player setting was rejected because the user requirement only needs a fixed minimum of 2 and a capacity maximum.

### Model pending players as reserved next-round participants

Decision: A late joiner in a playing room receives role pending-player when active player slots plus pending reservations are below capacity. The pending player has playerId null for current-round authority and a reservedPlayerId that identifies the slot to receive on promotion.

Rationale: A pending player is more than a spectator because the server promises automatic next-round entry. A reserved slot makes join order deterministic and lets the UI show that player three or player four is waiting for the next round.

Rejected alternatives: Treating all late joiners as spectators was rejected because it loses the next-round join behavior. Assigning a live playerId immediately was rejected because it creates ambiguity about whether the pending player can control the current round.

### Promote pending players only at server-owned round boundaries

Decision: The server promotes pending players when it creates the next same-map round or the next map cycle. Pending players do not need to send Ready or map votes before promotion, and they do not count as required voters or required ready players until after promotion.

Rationale: This keeps the current round fair and deterministic. It also matches the user's confirmation that the system directly lets pending players join the next round.

Rejected alternatives: Mid-round insertion was rejected because it changes combat fairness and spawn safety. Requiring pending players to press Ready was rejected because the user explicitly asked for automatic next-round participation.

### Use the lobby socket path for lobby-started gameplay handoff

Decision: Lobby-started gameplay must be observable by the frontend state that renders room mode. The implementation can satisfy this by registering room event handlers on the lobby socket and forwarding them into the room state store, or by consolidating lobby and room gameplay onto one shared socket for lobby-created rooms. Direct debug room joining can keep its existing separate room client path.

Rationale: The server already knows the lobby participant sockets that created and joined the staging room. Requiring a separate room socket to receive the start event creates a race and lacks a durable browser identity to associate the two sockets.

Rejected alternatives: Server-side targeting of a separate room socket was rejected because the current contracts do not provide a stable identity link between the lobby socket and a later room socket. Polling the room from the frontend was rejected because room gameplay is event-driven and already has Socket.IO event contracts.

### Clear local staging state on membership loss and exit acknowledgements

Decision: The lobby client must clear stagingState and staging status when Exit Room succeeds, when the current client is no longer a participant in received staging state, or when lobby state reports the current client has no in-room membership. Hoster close and kick notifications keep their existing explicit return-to-lobby behavior.

Rationale: A non-hoster can be removed correctly on the server but still appear stuck if the local client preserves stale stagingState. The client must treat loss of membership as authoritative.

Rejected alternatives: Waiting only for a staging-state broadcast to remaining room members was rejected because the leaving client can fail to receive another staging payload for a room it left.

### Keep spectators separate from pending players after capacity is exhausted

Decision: Capacity occupancy is active player slots plus pending reservations. Hit-eliminated players remain active player slots with roundStatus spectating. Once occupancy equals capacity, additional late joiners become role spectator with playerId null and no reservedPlayerId.

Rationale: This preserves the existing spectator feature while adding the missing pending-player path only where capacity still has player space.

Rejected alternatives: Counting pure spectators against room capacity was rejected because spectator count must not block active player reservations or mutate match results.

## Implementation Contract

Behavior:

- A waiting capacity 4 room with Alice and Bob starts gameplay after Alice and Bob are both ready. Alice becomes p1 and Bob becomes p2; p3 and p4 do not exist in the active GameState until players are promoted later.
- If Carol joins that playing capacity 4 room before the next round transition, Carol receives pending-player state, watches the current room state, cannot control a tank, and becomes p3 when the server starts the next round or next map cycle.
- If Dana also joins before that same transition, Dana receives the next reserved slot and becomes p4 at the same next transition after Carol, preserving join order.
- If Eve joins after p1 through p4 are active or reserved, Eve receives spectator state and never affects ready state, map votes, scores, tanks, or match results.
- If a non-hoster exits staging, that browser returns to lobby and no longer shows Ready, Exit Room, or stale staging controls for the old room.
- Lobby-started gameplay transitions the served browser from staging to room gameplay through real room events visible to the UI.

Interface / data shape:

- ServerRoomJoinedPayload role supports player, pending-player, and spectator.
- For role player, playerId is the assigned PlayerId and reservedPlayerId is absent.
- For role pending-player, playerId is null and reservedPlayerId is the PlayerId that will be assigned on promotion.
- For role spectator, playerId is null and reservedPlayerId is absent.
- ServerRoomStatePayload includes pendingPlayers in addition to players and spectators.
- A pending player snapshot contains clientId, displayName, connected, reservedPlayerId, and joinedAt.
- The lobby room list occupancy for a playing room reflects active player slots plus pending reservations; spectator count remains separate when surfaced.
- ClientPlayerInputPayload, ClientRoomReadyPayload, and ClientMapVotePayload from pending-player or spectator clients are rejected or ignored without mutating authoritative GameState, readyPlayerIds, map votes, or finalScores.
- Existing ranked ServerMatchEndedPayload includes only active players that were promoted before match completion; pending players that never reached an active round are excluded from participants and finalScores.

Failure modes:

- A room with fewer than two participants never starts gameplay even if all present participants are ready.
- A pending player disconnect removes that pending reservation and does not abandon the active match.
- An active player disconnect keeps the existing active-player disconnect semantics, including abandoned or cleanup state as already defined by the room loop.
- Invalid pending or spectator commands surface the existing room error channel or are silently ignored only where existing room command handling already uses silent ignore. In both cases the authoritative state remains unchanged.
- Unsupported setup values still normalize through the existing setup normalization path.

Acceptance criteria:

- Server tests cover capacity 4 starting with two ready participants, capacity 5 or 6 partial start with at least two ready participants, and no start with only one ready participant.
- Server tests cover one pending player, two pending players in join order, pending command rejection, pending disconnect cleanup, over-capacity spectator assignment, and promotion at both same-map next round and next map-cycle start.
- Frontend realtime tests cover lobby-started gameplay state reaching the rendered room client and non-hoster Exit Room clearing local staging state.
- Existing spectator, hit-player round spectating, ranked match result, Local Practice, and build tests still pass.
- Verification commands are npm test and npm run build. Served-browser smoke covers two-player capacity 4 start, a third player pending join, next-round promotion, and non-hoster exit.

Scope boundaries:

- In scope: in-memory lobby records, room loop records, shared event types, browser lobby/room clients, gameplay roster expansion helpers, React UI state, CSS for pending status, and targeted tests.
- Out of scope: persistence, deployment, auth, reconnect, matchmaking, new maps, new weapons, AI, and Local Practice control changes.

## Risks / Trade-offs

- [Risk] Expanding a roster after match start can leave missing scores, tanks, input entries, ready voters, or map voters. -> Mitigation: centralize promotion through game-state helper functions and test every state map after promotion.
- [Risk] Pending joins during round-over or map-vote can race with transition commands. -> Mitigation: process join membership changes before evaluating the next transition, and define that pending players present before transition creation are promoted into that transition.
- [Risk] Lobby socket room handlers can duplicate direct room client handlers. -> Mitigation: keep one active room-state owner for lobby-started rooms and keep direct room join limited to debug flow.
- [Risk] UI can confuse hit-player round spectating, pure spectators, and pending players. -> Mitigation: render active players, pending players, and spectators as separate statuses with distinct command gating.
- [Risk] Current specs and the done-but-unarchived Phase 5 change overlap. -> Mitigation: write this change as deltas to current spec names and preserve existing completed Phase 5 behavior instead of replacing it.

## Migration Plan

No durable data migration is required because rooms are in memory. The implementation can ship by updating shared contracts, server room/lobby state, frontend event handling, UI, and tests together. Rollback is a code rollback to the full-capacity gate and late-spectator-only behavior; no database cleanup is required.

## Open Questions

None. The pending player behavior is fixed by the user decision: pending players automatically join when the next round starts.
