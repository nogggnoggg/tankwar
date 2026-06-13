## 1. Tests First

- [x] [P] 1.1 Cover Zeabur Production Build And Start and Keep Local Defaults While Allowing Deployment Host Binding by extending realtime server tests for `HOST` env fallback, explicit listen option precedence, `PORT` behavior, and `/health`; verify with `npm test -- server/__tests__/realtimeServer.test.ts`.
- [x] [P] 1.2 Cover Persistent Match Record Storage On Zeabur and Store Match Records On A Mounted Persistent Volume by adding or extending match-record repository tests that prove `MATCH_RECORDS_FILE` points writes at a configured path, missing files initialize empty, and corrupt files fail loudly; verify with `npm test -- server/__tests__/matchRecords.test.ts`.
- [x] [P] 1.3 Cover Public MVP Realtime Validation and Add Zeabur Smoke Verification Script And Browser Checklist by defining smoke-script expectations for root HTML, `/health`, two Socket.IO clients, `server:welcome`, `server:client-count`, and `server:match-records-state`; verify with a local smoke run against a built server.

## 2. Production Runtime And Configuration

- [x] 2.1 Deliver Use Built Server Output For Zeabur Runtime by adding a production server bundle build, `npm run build:server`, and `npm start` so runtime uses `node dist-server/index.js` instead of `tsx`; verify `npm run build` creates `dist` and `dist-server`, then `npm start` serves the built app.
- [x] 2.2 Deliver Keep Local Defaults While Allowing Deployment Host Binding by updating realtime listen behavior so explicit listen options win, `process.env.HOST` is used when provided, and the local fallback remains loopback; verify with `npm test -- server/__tests__/realtimeServer.test.ts`.
- [x] 2.3 Deliver Zeabur Production Build And Start by adding Zeabur build/start configuration that runs `npm run build` and `npm run start`, plus package metadata needed for deterministic Node/npm deployment; verify by content review of `zbpack.json` and a successful `npm run build`.
- [x] 2.4 Deliver Persistent Match Record Storage On Zeabur by documenting `HOST=0.0.0.0`, Zeabur-provided `PORT`, `/data` volume mount, and `MATCH_RECORDS_FILE=/data/match-records.json`; verify by reviewing `docs/deployment/zeabur.md` against the deployment spec.

## 3. Smoke And Online Validation

- [x] 3.1 Deliver Add Zeabur Smoke Verification Script And Browser Checklist by implementing `scripts/zeabur-smoke.mjs` with clear failures for HTTP, health, Socket.IO, and recent-record event checks; verify with `node scripts/zeabur-smoke.mjs <local-built-server-url>`.
- [x] 3.2 Deliver Deployment Verification locally by running `npm test`, `npm run build`, `npm start`, and the local smoke script; completion requires every command to pass and the local production server to respond at root and `/health`.
- [x] 3.3 Deliver Public MVP Realtime Validation on Zeabur by deploying the service with the documented environment and volume, running `node scripts/zeabur-smoke.mjs <public-zeabur-url>`, and recording the public URL plus smoke result in the deployment guide.
- [x] 3.4 Deliver Public MVP Realtime Validation browser coverage by using the public Zeabur URL to create or join a lobby room, ready at least two players into gameplay, complete a multiplayer match, confirm Recent Results displays it, and confirm leave/disconnect cleanup removes stale room state; verify by recording the manual assertions in `docs/deployment/zeabur.md`.

## 4. Roadmap And Final Checks

- [x] 4.1 Deliver Roadmap Records Phase 7 Zeabur Deployment Completion by ensuring the roadmap delta records completed Phase 7 deployment, online MVP behavior, deployment current spec handoff, validation evidence, and post-MVP boundaries; verify with `spectra validate deploy-zeabur` and content review of `openspec/changes/deploy-zeabur/specs/tank-game-roadmap/spec.md`.
- [x] 4.2 Deliver final Deployment Verification by running `spectra analyze deploy-zeabur --json` with no Critical or Warning findings, then `spectra validate deploy-zeabur`; completion requires all apply tasks checked and no unresolved deployment blocker.
