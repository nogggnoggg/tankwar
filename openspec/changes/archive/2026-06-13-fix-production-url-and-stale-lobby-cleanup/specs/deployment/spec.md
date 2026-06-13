## ADDED Requirements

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
