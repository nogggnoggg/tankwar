## 1. Socket Count Contract And HUD

- [x] 1.1 Satisfy Realtime Event Contracts and Preserve ServerClientCountPayload As A Socket Count Contract by keeping `ServerClientCountPayload` as `{ connectedClients: number; clientIds: string[] }`, ensuring server broadcasts count connected Socket.IO sockets and matching socket ids, and verifying explicit connect/disconnect count updates in `server/__tests__/realtimeServer.test.ts` with `npm test`.
- [x] 1.2 Satisfy Browser Realtime Client Status and Label Realtime HUD As Sockets, Not Clients by changing the realtime HUD wording in `src/App.tsx` so the count is presented as sockets rather than human clients or players, while disconnected/unavailable realtime status and local-only gameplay remain usable; verify with `npm run build` and a browser smoke check that the visible label uses socket-count wording.

## 2. Browser Lifecycle Disconnect

- [x] 2.1 Satisfy Browser Realtime Client Status and Add Page Lifecycle Disconnects For Realtime And Room Clients by registering `pagehide` and `beforeunload` cleanup in the React shell so active realtime and room clients both disconnect when those events fire; verify with `npm run build` and a manual smoke check that closing or navigating away from a connected page triggers socket disconnect handling without an uncaught runtime error.
- [x] 2.2 Make realtime and room client disconnect calls idempotent so lifecycle cleanup can call them before connection, after connection, or more than once without throwing; verify through existing or added Vitest coverage for `src/realtime/socketClient.ts` and `src/realtime/roomClient.ts`, plus `npm test`.

## 3. Room Disconnect Cleanup

- [x] 3.1 Satisfy Disconnect And Room Cleanup and Keep Room Cleanup On Room Socket Disconnect by ensuring a disconnected assigned room socket clears its `p1` or `p2` slot, stops authoritative tick advancement for rooms without two assigned players, and broadcasts abandoned or waiting state to any remaining assigned client; verify with focused assertions in `server/__tests__/roomGameLoop.test.ts` and `npm test`.
- [x] 3.2 Satisfy Room Game Loop Verification by confirming empty rooms are removed or immediately deactivated after all assigned room sockets disconnect or time out, and that a later join for the same room id starts from fresh assignment data; verify with `server/__tests__/roomGameLoop.test.ts` and `npm test`.

## 4. Roadmap Integration

- [x] 4.1 Satisfy Roadmap Records Phase Handoff and Record Phase 3 Correction In The Roadmap by updating the roadmap timeline, Current Phase 2 Summary, Current Phase 3 Summary, and Phase 4 handoff language so future proposals learn that `server:client-count` is diagnostic socket count data and room slot cleanup is server-owned; verify by content review of `openspec/specs/tank-game-roadmap/spec.md` before archive and `spectra validate clarify-socket-count-and-disconnect-cleanup`.

## 5. Final Verification

- [x] 5.1 Satisfy Realtime Verification by running `npm test` and confirming realtime tests cover socket-count broadcasts, explicit disconnect count reduction, lifecycle-safe client cleanup, and no regression in test message exchange.
- [x] 5.2 Satisfy Room Game Loop Verification by running `npm test` and confirming room tests cover two-client assignment, input-driven room state, assigned socket disconnect cleanup, slot release, empty room cleanup, and match completion payload behavior.
- [x] 5.3 Verify integration by running `npm run build`, `spectra analyze clarify-socket-count-and-disconnect-cleanup --json`, and `spectra validate clarify-socket-count-and-disconnect-cleanup`; pass criteria are build success, no Critical or Warning analyzer findings, and validation success.
- [x] 5.4 Complete manual smoke verification by serving the built app through the realtime server, opening two browser pages, joining a room, confirming the HUD label uses socket-count wording, closing and reopening pages, confirming stale closed-page sockets disappear after explicit disconnect or Socket.IO timeout processing, and confirming remaining room state no longer represents a two-player active match after one room tab closes.
