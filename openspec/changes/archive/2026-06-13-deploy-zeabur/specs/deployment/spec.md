## ADDED Requirements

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
