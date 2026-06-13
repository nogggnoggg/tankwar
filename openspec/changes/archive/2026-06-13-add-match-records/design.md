## Context

Phase 5.5 completed four-map multiplayer map selection. Phase 6 now needs multiplayer match result persistence and recent match reads. The current server emits `server:match-ended` with the ranked participant result, final scores, timestamps, duration, rounds per map, ending map, and map cycle, but that result only exists in the transient socket event and in room memory.

This change turns completed multiplayer match results into readable recent records while staying within the local MVP scope before Phase 7 deployment. It does not add an external database, account identity, or deployment configuration, and it does not change gameplay completion rules.

## Goals / Non-Goals

**Goals:**

- Create a canonical match record from the exact `ServerMatchEndedPayload` emitted by a completed room match.
- Persist each completed match at most once, even if the server completion path is re-entered.
- Add shared realtime contracts so browser clients can request recent match records and receive JSON-compatible record payloads.
- Display recent match results in the lobby UI with winner, participant ranking, ending map, rounds per map, map cycle, duration, and ended time.
- Use a Node.js standard-library server-local JSON file store with a testable repository abstraction.
- Update the roadmap so Phase 7 deployment depends on the current `match-records` spec.

**Non-Goals:**

- No external database, ORM, Redis, cloud storage, account identity, authentication, authorization, or admin record deletion.
- No search, pagination, player statistics, leaderboard, season, ELO, or cross-server synchronization.
- No change to the existing `server:match-ended` payload shape or gameplay winner/ranking rules.
- No Local Practice match records. Phase 6 records only server-authoritative multiplayer room matches.
- No Zeabur volume or database provisioning. Phase 7 will configure deployment using this change's storage path contract.

## Decisions

### Use Local JSON Match Record Store

Add a server-side match record repository. By default it writes to `.data/match-records.json`; `MATCH_RECORDS_FILE` can override the full file path. The file format is a JSON plain object with `schemaVersion: 1` and `records: MatchRecordPayload[]`. The repository loads existing records at startup. If the file is missing, it starts empty and creates the parent directory on first write.

JSON file storage fits Phase 6 because the project has no database dependency and the roadmap describes a local MVP before Zeabur deployment. SQLite or PostgreSQL would introduce deployment and migration work that belongs outside this phase.

### Persist Exactly Once From Match-Ended Payload

The room game loop saves a record after it creates the `ServerMatchEndedPayload`. `MatchRecordPayload.recordId` is deterministic from `roomId`, `startedAt`, `endedAt`, `winnerPlayerId`, and `mapCycle`. If the repository already has that `recordId`, it keeps the existing record and does not append a duplicate.

This keeps persistence tied to the authoritative match-ended payload instead of deriving results from UI or lobby state. Random or write-time ids were rejected because retries or re-entry could create duplicate records.

### Limit Recent Records Without Adding Pagination

The repository retains the 50 newest completed match records by `endedAt`. Recent reads return records sorted by `endedAt` descending. The request payload accepts an optional `limit`; server normalization uses default 10, minimum 1, and maximum 20.

This gives UI and tests a fixed boundary and prevents unbounded JSON file growth. Full history and pagination are later record-management or leaderboard work.

### Expose Recent Match Records Through Realtime Events

Add shared events `client:match-records-request` and `server:match-records-state`. The client request payload is `{ limit?: number }`. The server response payload is `{ records: MatchRecordPayload[], generatedAt: string }`. The server responds to explicit requests and broadcasts default-limit recent records to connected lobby clients after a new record is saved.

Realtime events fit the current architecture because lobby state already uses Socket.IO. A REST endpoint would add another client-side loading and error path that is not needed for Phase 6.

### Render Recent Results In Lobby

The browser lobby client stores the latest recent match records payload. The Lobby screen renders a compact recent results surface. Each record row shows the winner identity, ending map, duration or ended time, map cycle, and participant ranking summary. The existing match-ended overlay remains the immediate result view and is not replaced by recent records.

This satisfies the Phase 6 requirement that recent match reads are visible from the frontend without adding a new route or full records page.

### Keep Persistence Failure Non-Blocking For Match-End Broadcast

If a record write fails, the server still emits the original `server:match-ended` event and transitions the room to ended. File I/O problems must not freeze a completed match. The failure is surfaced through logging or test-observable repository results, and `server:match-records-state` must not invent a record that was not saved.

### Record Phase 6 Handoff For Deployment

When this change archives, the roadmap Phase 6 row should become completed. The delivered behavior should name the match record store, recent records realtime events, and browser recent results UI. Phase 7 required specs should include `openspec/specs/match-records/spec.md`, and the deployment handoff should mention the `MATCH_RECORDS_FILE` persistent storage path contract.

## Implementation Contract

Behavior:

- A server-authoritative multiplayer room match that reaches `server:match-ended` creates one match record derived from the exact emitted result payload.
- Re-processing the same completed room match does not append duplicate records.
- Browser clients can request recent match records while connected to the realtime server and receive records ordered newest first.
- Lobby UI displays recent records without blocking room creation, staging, local practice, or active gameplay.
- Local Practice does not create match records.
- A New Session restart after a match starts a new room session; if that later session ends, it can create its own record with a different deterministic `recordId`.

Interface / data shape:

- `MatchRecordPayload` includes `recordId`, `roomId`, `winnerPlayerId`, `winnerClientId`, `participants`, `startedAt`, `endedAt`, `durationMs`, `finalScores`, `roundsPerMap`, `endingMapId`, `mapCycle`, and `createdAt`.
- `ClientMatchRecordsRequestPayload` includes optional `limit`.
- `ServerMatchRecordsStatePayload` includes `records` and `generatedAt`.
- JSON file shape is `{ "schemaVersion": 1, "records": [...] }`.
- Storage keeps at most 50 records; read limits normalize to default 10 and maximum 20.
- Event names are shared constants in the realtime contract module and must not be duplicated as raw strings in server/client code.

Failure modes:

- A missing records file starts as empty records and creates parent directories on first successful write.
- A corrupt or non-array records file causes repository initialization or load to fail loudly in tests and server startup; it must not silently erase the file.
- A write failure does not block `server:match-ended` broadcast or room ended state.
- Invalid request limits such as 0, negative numbers, NaN, or values over 20 normalize into the accepted 1 to 20 range.
- Records payloads remain JSON-compatible and contain no Socket.IO socket, DOM, Canvas, Map, Set, timer, class instance, or function references.

Acceptance criteria:

- Automated tests cover record creation from `ServerMatchEndedPayload`, deterministic `recordId`, duplicate suppression, newest-first reads, limit normalization, missing-file initialization, and storage cap trimming.
- Room game loop tests verify a completed multiplayer match saves exactly one record and still emits `server:match-ended` exactly once.
- Realtime contract tests verify new event names and payload JSON compatibility.
- Frontend realtime tests verify request/response state handling for recent match records.
- `npm test` and `npm run build` pass.
- Served browser verification confirms a completed multiplayer match appears in the recent records panel and layout remains usable on desktop and narrow viewport.
- `spectra validate add-match-records` passes.

Scope boundaries:

- In scope: server-local JSON file repository, match-ended integration, shared realtime events, recent records UI, roadmap/spec updates, automated and served-browser verification.
- Out of scope: external database, Zeabur deployment config, persistent volume provisioning, authentication, account identity, global leaderboard, search, pagination, record deletion, editing records, and Local Practice records.

## Risks / Trade-offs

- [Risk] JSON file persistence is not suitable for multi-instance deployment. Mitigation: Phase 7 deployment validates a single-service MVP and records `MATCH_RECORDS_FILE` persistence requirements; database migration remains a later enhancement.
- [Risk] File corruption could destroy recent records if overwritten blindly. Mitigation: corrupt files load as errors instead of silently resetting to empty, with tests covering the behavior.
- [Risk] Persistence code could duplicate records if room end handling is re-entered. Mitigation: deterministic `recordId` and repository duplicate suppression are required acceptance criteria.
- [Risk] Realtime records UI could be mistaken for authoritative active room state. Mitigation: records payloads are read-only completed match data, and socket count remains diagnostic only.
- [Risk] Additional lobby UI could crowd existing panels. Mitigation: recent records use compact rows and must pass desktop and narrow served-browser checks.
