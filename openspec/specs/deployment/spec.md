# deployment Specification

## Purpose

TBD - created by archiving change 'deploy-zeabur'. Update Purpose after archive.

## Requirements

### Requirement: Zeabur Production Build And Start

The project SHALL define a reproducible production build and start contract for Zeabur. The production build MUST typecheck the client and server code, build the Vite frontend into `dist`, and build a Node-runnable server output into `dist-server`. The production start command MUST run the built server output with Node, MUST serve the `dist` frontend assets from the same origin as Socket.IO, MUST use Zeabur-provided `PORT` when no explicit listen port is supplied, and MUST support a deployment host override through `HOST`.

#### Scenario: Production build emits client and server outputs

- **WHEN** `npm run build` runs for deployment
- **THEN** TypeScript validates frontend, shared realtime contracts, server modules, and deployment smoke script inputs
- **THEN** Vite emits the browser application under `dist`
- **THEN** the server build emits a Node-runnable entry under `dist-server`
- **THEN** the build completes without requiring a TypeScript runner at production runtime

#### Scenario: Production start uses built server output

- **WHEN** `npm start` runs after a successful production build
- **THEN** the process starts the built realtime server output with Node
- **THEN** the server serves the React application HTML from the root URL
- **THEN** the same origin accepts Socket.IO connections
- **THEN** the process does not require `tsx` or TypeScript source execution at runtime

#### Scenario: Deployment host and port are environment driven

- **WHEN** the production server starts without an explicit listen option
- **WHEN** `HOST` is `0.0.0.0` and `PORT` is `3000`
- **THEN** the server listens on host `0.0.0.0`
- **THEN** the server listens on port `3000`
- **THEN** the startup result reports the resolved host, port, and HTTP URL

#### Scenario: Local listen default remains loopback

- **WHEN** the realtime server starts without an explicit listen option
- **WHEN** `HOST` is not configured
- **THEN** the server uses the existing local loopback host default
- **THEN** tests that start the server on an ephemeral local port remain valid

#### Scenario: Zeabur build configuration points at production commands

- **WHEN** Zeabur imports the project from source
- **THEN** the project configuration identifies `npm run build` as the build command
- **THEN** the project configuration identifies `npm run start` as the start command
- **THEN** Zeabur can build and start the service without using local development commands


<!-- @trace
source: deploy-zeabur
updated: 2026-06-13
code:
  - vite.server.config.d.ts
  - src/App.tsx
  - src/realtime/lobbyClient.ts
  - zbpack.json
  - tsconfig.node.json
  - src/styles.css
  - server/realtime.ts
  - dist-server/index.js
  - dist-server/maps/training-yard/map.json
  - public/maps/desert-base/map.json
  - scripts/zeabur-smoke.mjs
  - src/game/maps.ts
  - dist-server/maps/desert-base/map.json
  - src/game/mapPackageSchema.ts
  - src/game/render.ts
  - CLAUDE.md
  - dist-server/maps/crossfire/map.json
  - public/maps/training-yard/map.json
  - server/matchRecords.ts
  - package.json
  - src/game/types.ts
  - src/RecentMatchRecordsPanel.tsx
  - vite.server.config.js
  - server/lobby.ts
  - public/maps/crossfire/map.json
  - public/maps/split-field/map.json
  - vite.server.config.ts
  - src/realtime/events.ts
  - dist-server/maps/fortress-grid/map.json
  - zeabur-persistent.template.yaml
  - public/maps/fortress-grid/map.json
  - dist-server/maps/split-field/map.json
  - server/gameLoop.ts
  - server/rooms.ts
  - src/realtime/roomClient.ts
  - dist-server/maps/catalog.json
  - docs/deployment/zeabur.md
  - public/maps/catalog.json
  - server/events.ts
tests:
  - server/__tests__/roomGameLoop.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - server/__tests__/lobbyStaging.test.ts
  - src/game/__tests__/mapVoting.test.ts
  - src/game/__tests__/matchFlow.test.ts
  - src/realtime/__tests__/events.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/game/__tests__/render.test.ts
  - src/game/__tests__/mapPackageSchema.test.ts
  - src/realtime/__tests__/lobbyClient.test.ts
  - server/__tests__/realtimeServer.test.ts
-->

---
### Requirement: Persistent Match Record Storage On Zeabur

The Zeabur deployment SHALL configure match-record persistence to use a mounted persistent volume. The deployed service MUST set `MATCH_RECORDS_FILE` to a file path under the mounted volume directory, and the volume mount directory MUST be documented as `/data` for the MVP deployment. The deployment MUST preserve the existing schema version, duplicate suppression, retention limit, newest-first reads, missing-file initialization, and corrupt-file loud failure behavior from the match-records capability.

#### Scenario: Deployment points match records at mounted storage

- **WHEN** the Zeabur service is configured for the MVP deployment
- **THEN** the service has a persistent volume mounted at `/data`
- **THEN** the service environment includes `MATCH_RECORDS_FILE=/data/match-records.json`
- **THEN** completed multiplayer matches write records to that configured file

#### Scenario: Missing mounted record file initializes safely

- **WHEN** the mounted `/data` volume exists
- **WHEN** `/data/match-records.json` does not exist at service startup
- **THEN** the match records repository starts with zero records
- **THEN** the first completed multiplayer match creates the parent directory when needed and writes the schema version one records file

#### Scenario: Existing mounted record file survives restart

- **WHEN** a deployed service has persisted a completed multiplayer match record under `/data/match-records.json`
- **WHEN** the service restarts with the same mounted volume and `MATCH_RECORDS_FILE` value
- **THEN** a recent match records request returns that persisted record
- **THEN** the record remains ordered according to the existing newest-first match-record rules

#### Scenario: Corrupt mounted record file fails loudly

- **WHEN** `/data/match-records.json` exists but is not a schema version one match-record store
- **THEN** repository initialization or loading fails with an explicit error
- **THEN** the server does not silently erase the mounted file
- **THEN** the deployment guide instructs the operator to inspect, repair, or replace the mounted file before trusting recent results


<!-- @trace
source: deploy-zeabur
updated: 2026-06-13
code:
  - vite.server.config.d.ts
  - src/App.tsx
  - src/realtime/lobbyClient.ts
  - zbpack.json
  - tsconfig.node.json
  - src/styles.css
  - server/realtime.ts
  - dist-server/index.js
  - dist-server/maps/training-yard/map.json
  - public/maps/desert-base/map.json
  - scripts/zeabur-smoke.mjs
  - src/game/maps.ts
  - dist-server/maps/desert-base/map.json
  - src/game/mapPackageSchema.ts
  - src/game/render.ts
  - CLAUDE.md
  - dist-server/maps/crossfire/map.json
  - public/maps/training-yard/map.json
  - server/matchRecords.ts
  - package.json
  - src/game/types.ts
  - src/RecentMatchRecordsPanel.tsx
  - vite.server.config.js
  - server/lobby.ts
  - public/maps/crossfire/map.json
  - public/maps/split-field/map.json
  - vite.server.config.ts
  - src/realtime/events.ts
  - dist-server/maps/fortress-grid/map.json
  - zeabur-persistent.template.yaml
  - public/maps/fortress-grid/map.json
  - dist-server/maps/split-field/map.json
  - server/gameLoop.ts
  - server/rooms.ts
  - src/realtime/roomClient.ts
  - dist-server/maps/catalog.json
  - docs/deployment/zeabur.md
  - public/maps/catalog.json
  - server/events.ts
tests:
  - server/__tests__/roomGameLoop.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - server/__tests__/lobbyStaging.test.ts
  - src/game/__tests__/mapVoting.test.ts
  - src/game/__tests__/matchFlow.test.ts
  - src/realtime/__tests__/events.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/game/__tests__/render.test.ts
  - src/game/__tests__/mapPackageSchema.test.ts
  - src/realtime/__tests__/lobbyClient.test.ts
  - server/__tests__/realtimeServer.test.ts
-->

---
### Requirement: Public MVP Realtime Validation

The deployed Zeabur service SHALL support public validation of the existing TankWar MVP behavior. Validation MUST cover HTTP availability, `/health`, same-origin Socket.IO, lobby room creation, staging readiness, multiplayer gameplay, match completion, recent match record reads, and disconnect or leave cleanup. Automated smoke validation MUST cover stable protocol checks, and browser validation MUST cover user-facing lobby, staging, gameplay, and recent results behavior.

#### Scenario: Public HTTP and health checks pass

- **WHEN** the deployed public base URL is requested
- **THEN** the service returns the built TankWar HTML application
- **WHEN** `/health` is requested on the deployed public base URL
- **THEN** the response status is success
- **THEN** the response body contains JSON with `ok` equal to `true`
- **THEN** the response body contains a numeric connected client count

#### Scenario: Public Socket.IO smoke connects two clients

- **WHEN** the deployment smoke script connects two Socket.IO clients to the public base URL
- **THEN** both clients connect through the same public origin
- **THEN** each client can receive `server:welcome` after sending `client:hello`
- **THEN** at least one client receives a `server:client-count` payload showing two connected sockets
- **THEN** a recent match records request receives `server:match-records-state`

#### Scenario: Public browser validation completes a multiplayer match

- **WHEN** two or more browser sessions open the deployed public URL
- **WHEN** the sessions set display names, create or join a lobby room, mark ready, and enter gameplay
- **THEN** all active player sessions see the same room id and server-authoritative gameplay state
- **WHEN** the players complete a multiplayer match
- **THEN** each room session receives the match-ended result
- **THEN** returning to the lobby shows the completed match in Recent Results

#### Scenario: Public disconnect and leave cleanup is validated

- **WHEN** a browser participant exits a playing room through the visible Lobby action
- **THEN** that browser returns to the full lobby without stale room, staging, pending-player, spectator, match-ended, or abandoned controls
- **WHEN** a connected browser is closed or disconnected
- **THEN** the server removes that socket through explicit disconnect delivery or Socket.IO timeout handling
- **THEN** empty gameplay rooms are removed from the lobby room list

#### Scenario: Local practice remains available

- **WHEN** the deployed public app is open
- **WHEN** the user starts Local Practice instead of joining a multiplayer room
- **THEN** local practice remains playable with package-backed map choices
- **THEN** local practice does not create match records


<!-- @trace
source: deploy-zeabur
updated: 2026-06-13
code:
  - vite.server.config.d.ts
  - src/App.tsx
  - src/realtime/lobbyClient.ts
  - zbpack.json
  - tsconfig.node.json
  - src/styles.css
  - server/realtime.ts
  - dist-server/index.js
  - dist-server/maps/training-yard/map.json
  - public/maps/desert-base/map.json
  - scripts/zeabur-smoke.mjs
  - src/game/maps.ts
  - dist-server/maps/desert-base/map.json
  - src/game/mapPackageSchema.ts
  - src/game/render.ts
  - CLAUDE.md
  - dist-server/maps/crossfire/map.json
  - public/maps/training-yard/map.json
  - server/matchRecords.ts
  - package.json
  - src/game/types.ts
  - src/RecentMatchRecordsPanel.tsx
  - vite.server.config.js
  - server/lobby.ts
  - public/maps/crossfire/map.json
  - public/maps/split-field/map.json
  - vite.server.config.ts
  - src/realtime/events.ts
  - dist-server/maps/fortress-grid/map.json
  - zeabur-persistent.template.yaml
  - public/maps/fortress-grid/map.json
  - dist-server/maps/split-field/map.json
  - server/gameLoop.ts
  - server/rooms.ts
  - src/realtime/roomClient.ts
  - dist-server/maps/catalog.json
  - docs/deployment/zeabur.md
  - public/maps/catalog.json
  - server/events.ts
tests:
  - server/__tests__/roomGameLoop.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - server/__tests__/lobbyStaging.test.ts
  - src/game/__tests__/mapVoting.test.ts
  - src/game/__tests__/matchFlow.test.ts
  - src/realtime/__tests__/events.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/game/__tests__/render.test.ts
  - src/game/__tests__/mapPackageSchema.test.ts
  - src/realtime/__tests__/lobbyClient.test.ts
  - server/__tests__/realtimeServer.test.ts
-->

---
### Requirement: Deployment Verification

The project SHALL verify Zeabur deployment readiness through automated tests, production build, local production start, smoke script execution, browser validation, and Spectra validation. Verification MUST cover the production command contract, host environment fallback, health endpoint, Socket.IO public routing, persistent match record configuration, and roadmap/spec consistency.

#### Scenario: Automated tests cover deployment-sensitive behavior

- **WHEN** `npm test` runs
- **THEN** tests verify the realtime server can use `HOST` from the environment when no explicit listen host is supplied
- **THEN** tests verify explicit listen options still override environment values
- **THEN** tests verify the health endpoint, Socket.IO lifecycle, and match-record event path remain compatible with existing contracts

#### Scenario: Local production build and start are verified

- **WHEN** `npm run build` completes
- **WHEN** `npm start` runs against the build output
- **THEN** the root URL serves the built app
- **THEN** `/health` returns a success response
- **THEN** a local smoke run can connect Socket.IO clients and request recent match records

#### Scenario: Deployed smoke and browser validation are recorded

- **WHEN** the Zeabur service is deployed with the configured environment and volume
- **THEN** the deployment smoke script passes against the public URL
- **THEN** browser validation records that lobby, staging, gameplay, recent match records, and disconnect cleanup work on the public URL
- **THEN** the deployment guide lists the exact checks that were performed

#### Scenario: Spectra validation remains clean

- **WHEN** deployment implementation is complete
- **THEN** `spectra validate deploy-zeabur` passes
- **THEN** the deployment change can be archived into the current `deployment` and `tank-game-roadmap` specs

<!-- @trace
source: deploy-zeabur
updated: 2026-06-13
code:
  - vite.server.config.d.ts
  - src/App.tsx
  - src/realtime/lobbyClient.ts
  - zbpack.json
  - tsconfig.node.json
  - src/styles.css
  - server/realtime.ts
  - dist-server/index.js
  - dist-server/maps/training-yard/map.json
  - public/maps/desert-base/map.json
  - scripts/zeabur-smoke.mjs
  - src/game/maps.ts
  - dist-server/maps/desert-base/map.json
  - src/game/mapPackageSchema.ts
  - src/game/render.ts
  - CLAUDE.md
  - dist-server/maps/crossfire/map.json
  - public/maps/training-yard/map.json
  - server/matchRecords.ts
  - package.json
  - src/game/types.ts
  - src/RecentMatchRecordsPanel.tsx
  - vite.server.config.js
  - server/lobby.ts
  - public/maps/crossfire/map.json
  - public/maps/split-field/map.json
  - vite.server.config.ts
  - src/realtime/events.ts
  - dist-server/maps/fortress-grid/map.json
  - zeabur-persistent.template.yaml
  - public/maps/fortress-grid/map.json
  - dist-server/maps/split-field/map.json
  - server/gameLoop.ts
  - server/rooms.ts
  - src/realtime/roomClient.ts
  - dist-server/maps/catalog.json
  - docs/deployment/zeabur.md
  - public/maps/catalog.json
  - server/events.ts
tests:
  - server/__tests__/roomGameLoop.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - server/__tests__/lobbyStaging.test.ts
  - src/game/__tests__/mapVoting.test.ts
  - src/game/__tests__/matchFlow.test.ts
  - src/realtime/__tests__/events.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/game/__tests__/render.test.ts
  - src/game/__tests__/mapPackageSchema.test.ts
  - src/realtime/__tests__/lobbyClient.test.ts
  - server/__tests__/realtimeServer.test.ts
-->

---
### Requirement: Canonical Volume-Backed Production URL

The Zeabur production deployment SHALL expose `https://tankwar.zeabur.app` as the player-facing canonical TankWar URL only when that URL routes to the volume-backed service with `/data` mounted and `MATCH_RECORDS_FILE=/data/match-records.json` configured. The legacy direct-deploy non-volume service MUST be removed, stopped, or stripped of its public domain so it cannot be mistaken for the persistent MVP baseline. Deployment documentation MUST record the final canonical URL, any remaining service alias, and the verified legacy service action.

#### Scenario: Canonical URL serves the volume-backed service

- **WHEN** `https://tankwar.zeabur.app` is requested after this change is applied
- **THEN** the response serves the built TankWar application from the volume-backed service
- **WHEN** `/health` is requested on `https://tankwar.zeabur.app`
- **THEN** the response body has `ok` equal to `true`
- **THEN** the response body includes a numeric connected client count
- **THEN** the running service uses `MATCH_RECORDS_FILE=/data/match-records.json`

#### Scenario: Legacy non-volume service is not a player entry point

- **WHEN** the original direct-deploy non-volume service is inspected after this change is applied
- **THEN** it is deleted, stopped, or has no public `tankwar.zeabur.app` binding
- **THEN** player-facing documentation does not direct users to the non-volume service
- **THEN** the deployment notes record the verified action used to disable or remove that legacy entry point

#### Scenario: Persistent service URL is documented as alias only

- **WHEN** `https://tankwar-persistent.zeabur.app` remains available after the canonical URL is moved
- **THEN** deployment documentation identifies it as a service URL or transitional alias
- **THEN** documentation identifies `https://tankwar.zeabur.app` as the player-facing URL
- **THEN** validation instructions use `https://tankwar.zeabur.app` as the base URL

#### Scenario: Public validation runs against canonical URL

- **WHEN** production validation runs after URL cleanup
- **THEN** the smoke script uses `https://tankwar.zeabur.app` as the target base URL
- **THEN** browser validation opens `https://tankwar.zeabur.app`
- **THEN** validation covers lobby, staging, gameplay, match completion, Recent Results, Lobby return, and stale room cleanup on the canonical URL

<!-- @trace
source: fix-production-url-and-stale-lobby-cleanup
updated: 2026-06-13
code:
  - dist-server/maps/split-field/map.json
  - public/maps/split-field/map.json
  - src/styles.css
  - public/maps/fortress-grid/map.json
  - src/App.tsx
  - zbpack.json
  - src/game/mapPackageSchema.ts
  - dist-server/maps/desert-base/map.json
  - public/maps/catalog.json
  - public/maps/desert-base/map.json
  - tsconfig.node.json
  - dist-server/maps/crossfire/map.json
  - dist-server/index.js
  - src/realtime/roomClient.ts
  - public/maps/training-yard/map.json
  - src/realtime/lobbyClient.ts
  - zeabur-persistent.template.yaml
  - scripts/zeabur-smoke.mjs
  - server/events.ts
  - package.json
  - vite.server.config.ts
  - AGENTS.md
  - src/realtime/events.ts
  - server/realtime.ts
  - dist-server/maps/fortress-grid/map.json
  - server/lobby.ts
  - vite.server.config.js
  - dist-server/maps/training-yard/map.json
  - public/maps/crossfire/map.json
  - src/game/maps.ts
  - src/game/types.ts
  - server/rooms.ts
  - dist-server/maps/catalog.json
  - vite.server.config.d.ts
  - docs/deployment/zeabur.md
  - CLAUDE.md
  - server/gameLoop.ts
  - src/RecentMatchRecordsPanel.tsx
  - src/game/render.ts
  - server/matchRecords.ts
tests:
  - src/__tests__/recentMatchRecordsPanel.test.tsx
  - server/__tests__/roomGameLoop.test.ts
  - src/game/__tests__/mapPackageSchema.test.ts
  - server/__tests__/variablePlayerRoomsSpectators.test.ts
  - src/realtime/__tests__/roomClient.test.ts
  - src/game/__tests__/mapVoting.test.ts
  - src/realtime/__tests__/lobbyClient.test.ts
  - server/__tests__/lobbyStaging.test.ts
  - src/game/__tests__/matchFlow.test.ts
  - src/game/__tests__/render.test.ts
  - server/__tests__/realtimeServer.test.ts
  - server/__tests__/matchRecords.test.ts
  - src/realtime/__tests__/events.test.ts
-->