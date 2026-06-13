# Zeabur Deployment

This project deploys as one Node.js service that serves the built Vite app and the same-origin Socket.IO server.

## Deployment Identity

Current volume-backed MVP deployment:

| Field | Value |
| --- | --- |
| Project | `TankWar` |
| Project ID | `6a2411c52fe98e0879e0eed1` |
| Environment ID | `6a2411c595b39806d284aa37` |
| Service | `tankwar-persistent` |
| Service ID | `6a2d2b2a2871baed5fc63a16` |
| Canonical public URL | `https://tankwar.zeabur.app` |
| Service alias URL | `https://tankwar-persistent.zeabur.app` |

The earlier direct-deploy service `tankwar` (`6a2d20002871baed5fc636bf`) is the legacy non-volume service. On 2026-06-13, `tankwar.zeabur.app` was removed from that legacy service and bound to the volume-backed `tankwar-persistent` service. The legacy service currently has no public domains and must not be used as the persistent MVP baseline.

## Build And Start

Zeabur reads `zbpack.json`:

```json
{
  "build_command": "npm run build",
  "start_command": "npm run start"
}
```

`npm run build` typechecks the project, builds frontend assets into `dist`, and builds the server entry into `dist-server/index.js`. `npm run start` runs `node dist-server/index.js`.

The service requires these variables:

| Variable | Value | Purpose |
| --- | --- | --- |
| `HOST` | `0.0.0.0` | Bind the Node server to the container interface Zeabur can route to. |
| `PORT` | Zeabur-provided | The server reads this automatically. Do not hard-code it. |
| `MATCH_RECORDS_FILE` | `/data/match-records.json` | Store recent match records on the mounted persistent volume. |

## Persistent Volume

Mount a Zeabur Volume at `/data` before trusting match persistence. Match records are stored at `/data/match-records.json` using schema version 1.

Current apply status on 2026-06-13:

- Runtime variables are set to `HOST=0.0.0.0` and `MATCH_RECORDS_FILE=/data/match-records.json`.
- The current Zeabur CLI exposes no direct `volume` command, so the volume-backed service was deployed from `zeabur-persistent.template.yaml`.
- Service exec on `tankwar-persistent` confirmed `/data` is mounted as its own mount point and `MATCH_RECORDS_FILE=/data/match-records.json`.
- The original direct-deploy service wrote match records to `/data/match-records.json` on the root overlay filesystem and should not be used as the persistence baseline.

Operational notes:

- Zeabur services are stateless without a volume; the `/data` mount keeps match records across service restarts.
- Enabling a volume changes restart behavior to a recreate-style restart with brief downtime.
- Mounting a volume clears existing data in that mount directory. Back up existing data first if the service already wrote useful records there.
- Keep the MVP as a single service instance. The JSON file store is not designed for concurrent writes from multiple app instances.
- If `/data/match-records.json` becomes corrupt, the app fails loudly rather than erasing it. Inspect, repair, or replace the file before trusting Recent Results again.

## Health Check

Configure the Zeabur health check path to:

```text
/health
```

A healthy response is JSON with `ok: true` and numeric `connectedClients`.

## Smoke Verification

After deployment, run:

```powershell
node scripts/zeabur-smoke.mjs https://your-service.zeabur.app
```

The smoke script verifies:

- the root URL returns the built HTML app
- `/health` returns `ok: true`
- two Socket.IO clients connect through the public origin
- `client:hello` receives `server:welcome`
- `server:client-count` reaches two sockets
- `client:match-records-request` receives `server:match-records-state`

## Browser Validation Checklist

Record the deployed public URL and results here during apply:

| Check | Result |
| --- | --- |
| Public URL | `https://tankwar.zeabur.app` |
| Service alias | `https://tankwar-persistent.zeabur.app` remains provisioned on the same volume-backed service |
| Smoke command | Passed on 2026-06-13: `node scripts/zeabur-smoke.mjs https://tankwar.zeabur.app` |
| Runtime variables | Verified on service `6a2d2b2a2871baed5fc63a16`: `HOST=0.0.0.0`, `MATCH_RECORDS_FILE=/data/match-records.json`, Zeabur `PORT=${WEB_PORT}` |
| Persistent volume | Passed on service `6a2d2b2a2871baed5fc63a16`: `/data` reports as its own mount point and is writable |
| Legacy service action | Removed `tankwar.zeabur.app` from legacy service `tankwar` (`6a2d20002871baed5fc636bf`); `npx zeabur@latest domain list --id 6a2d20002871baed5fc636bf -i=false` returned no domains |
| Browser lobby/staging/gameplay | Passed on canonical URL after redeploy: production Socket.IO players `Codex Canonical A` and `Codex Canonical B` created room `room-5`, entered staging and gameplay on Crossfire, and the browser lobby remained connected |
| Match completion | Passed on canonical URL: room `room-5` completed three rounds, emitted `winnerPlayerId=p1`, final score `p1=3`, `p2=0` |
| Recent Results after completed match | Passed on canonical URL: browser lobby displayed `Codex Canonical A wins`, `Room room-5`, `Crossfire`, `#1 Codex Canonical A 3 | #2 Codex Canonical B 0` |
| Leave/disconnect cleanup | Passed on canonical URL: after both production players left and disconnected, the browser lobby showed Rooms 0, Server Players 0, no `Persistent Vertical 178134569453`, and no `Persist A` |

Manual browser validation steps:

1. Open at least two browser sessions on the deployed URL.
2. Set display names.
3. Create a lobby room and join it from the second session.
4. Mark both players ready and confirm both enter gameplay with the same room id.
5. Complete a multiplayer match and confirm the match-ended result appears.
6. Return to the lobby and confirm Recent Results includes the completed match.
7. Use the visible Lobby action or close a browser session, then confirm stale room, staging, pending-player, spectator, match-ended, and abandoned controls are cleared.

## Deferred Work

Authentication, custom domain automation, database-backed records, Redis or Socket.IO adapter scaling, multi-instance room state, and map marketplace behavior are post-MVP work.
