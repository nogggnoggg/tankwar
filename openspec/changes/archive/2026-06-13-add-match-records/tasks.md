## 1. Tests First

- [x] [P] 1.1 Match Records Persist Completed Multiplayer Results, Recent Match Records Are Readable, Use Local JSON Match Record Store, Limit Recent Records Without Adding Pagination: add `server/__tests__/matchRecords.test.ts` to verify record creation, deterministic `recordId`, duplicate suppression, newest-first reads, limit normalization, missing-file initialization, corrupt-file failure, and 50-record retention; verify with `npm test -- server/__tests__/matchRecords.test.ts`.
- [x] [P] 1.2 Match Records Realtime Event Contracts, Expose Recent Match Records Through Realtime Events: extend `src/realtime/__tests__/events.test.ts` and `src/realtime/__tests__/lobbyClient.test.ts` to verify `client:match-records-request`, `server:match-records-state`, payload serializability, limit request handling, client state update, and connected request behavior; verify with `npm test -- src/realtime/__tests__/events.test.ts src/realtime/__tests__/lobbyClient.test.ts`.
- [x] [P] 1.3 Room Match Completion Persists Match Record, Persist Exactly Once From Match-Ended Payload, Keep Persistence Failure Non-Blocking For Match-End Broadcast: extend `server/__tests__/roomGameLoop.test.ts` to verify a completed multiplayer match saves exactly one record, duplicate completion does not append another record, and repository write failure does not block `server:match-ended`; verify with `npm test -- server/__tests__/roomGameLoop.test.ts`.
- [x] [P] 1.4 Browser Displays Recent Match Results, Render Recent Results In Lobby: add frontend rendering or state tests that verify empty records, newest-first recent records, winner/map/duration/ranking summary, and unchanged lobby actions; verify with the relevant Vitest frontend tests.

## 2. Core Implementation

- [x] 2.1 Use Local JSON Match Record Store, Recent Match Records Are Readable: implement `server/matchRecords.ts` so JSON file schemaVersion 1, missing-file empty start, parent directory creation, corrupt-file loud failure, newest-first read, limit normalization, and 50-record retention all satisfy the spec; verify with `npm test -- server/__tests__/matchRecords.test.ts`.
- [x] 2.2 Persist Exactly Once From Match-Ended Payload, Room Match Completion Persists Match Record, Keep Persistence Failure Non-Blocking For Match-End Broadcast: inject the repository into room game loop / realtime server so a completed room match creates one record from the emitted `ServerMatchEndedPayload`, suppresses duplicates, and keeps ended state plus match-ended broadcast on write failure; verify with `npm test -- server/__tests__/roomGameLoop.test.ts server/__tests__/variablePlayerRoomsSpectators.test.ts`.
- [x] 2.3 Expose Recent Match Records Through Realtime Events, Match Records Realtime Event Contracts: extend shared realtime events, server handlers, and browser lobby client so connected clients can request recent records, receive `server:match-records-state`, and get default-limit refresh after a new saved record; verify with `npm test -- src/realtime/__tests__/events.test.ts src/realtime/__tests__/lobbyClient.test.ts server/__tests__/realtimeServer.test.ts`.
- [x] 2.4 Browser Displays Recent Match Results, Render Recent Results In Lobby: add a compact Lobby recent results surface that shows winner, ended time or duration, ending map, mapCycle, and participant ranking summary, keeps an empty state safe, and does not block Local Practice/Create Room/Join/Staging; verify with frontend tests and served browser smoke.

## 3. Roadmap And Phase 7 Handoff

- [x] 3.1 Record Phase 6 Handoff For Deployment, Roadmap Records Phase 6 Match Records Completion: ensure the roadmap delta updates the Phase 6 row, timeline, current phase summary, and Required Current Specs By Phase so Phase 7 depends on `openspec/specs/match-records/spec.md` and the `MATCH_RECORDS_FILE` storage path contract; verify with `spectra validate add-match-records` and content review.

## 4. Final Verification

- [x] 4.1 Match Records Verification: run `npm test` and confirm match records repository, room completion persistence, realtime payload, browser client state, and existing lobby/room/game tests all pass.
- [x] 4.2 Match Records Verification: run `npm run build` and confirm TypeScript shared contracts, server modules, React UI, and Vite build all pass.
- [x] 4.3 Match Records Verification: run served browser smoke and confirm a completed multiplayer match appears in the recent results panel, with usable desktop and narrow viewport layout.
- [x] 4.4 Match Records Verification: run `spectra analyze add-match-records --json` with no Critical/Warning findings, run `spectra validate add-match-records`, and confirm apply instructions show all tasks complete before archive.
