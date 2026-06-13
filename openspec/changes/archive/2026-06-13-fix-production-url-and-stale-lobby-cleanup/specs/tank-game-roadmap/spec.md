## ADDED Requirements

### Requirement: Roadmap Records Production URL And Stale Lobby Cleanup Completion

The roadmap SHALL record `fix-production-url-and-stale-lobby-cleanup` after the change is applied and archived. The recorded behavior MUST state the final canonical player-facing URL, the action taken on the legacy non-volume service, the public stale room/player cleanup result, and the verification evidence for canonical URL smoke and browser validation. The roadmap MUST continue to identify authentication, database-backed records, scaling, multi-instance room state, and map marketplace behavior as post-MVP boundaries.

#### Scenario: Roadmap records canonical URL fix

- **WHEN** `fix-production-url-and-stale-lobby-cleanup` is applied and archived
- **THEN** the roadmap records `https://tankwar.zeabur.app` as the canonical player-facing URL when that URL routes to the volume-backed service
- **THEN** the roadmap records whether `https://tankwar-persistent.zeabur.app` remains as a service URL or transitional alias
- **THEN** the roadmap no longer describes `https://tankwar-persistent.zeabur.app` as the only correct play URL

#### Scenario: Roadmap records legacy service handling

- **WHEN** `fix-production-url-and-stale-lobby-cleanup` is applied and archived
- **THEN** the roadmap records the verified action taken for the legacy non-volume service
- **THEN** the roadmap states that the legacy direct-deploy service no longer provides the player-facing persistent baseline
- **THEN** later deployment proposals can discover the final production URL state by reading this roadmap

#### Scenario: Roadmap records stale lobby cleanup result

- **WHEN** `fix-production-url-and-stale-lobby-cleanup` is applied and archived
- **THEN** the roadmap records that `Persistent Vertical 178134569453` and `Persist A` were cleanup residue from validation
- **THEN** the roadmap records the final public lobby validation result after cleanup
- **THEN** the roadmap records that leave, disconnect, timeout, host leave, pending-player leave, spectator leave, and empty room cleanup are covered by the production hardening change

#### Scenario: Roadmap preserves post-MVP boundaries

- **WHEN** `fix-production-url-and-stale-lobby-cleanup` is recorded
- **THEN** the roadmap keeps authentication outside this change
- **THEN** the roadmap keeps database-backed records outside this change
- **THEN** the roadmap keeps Redis or Socket.IO adapter scaling, multi-instance room state, custom purchased domain automation, and map marketplace behavior outside this change
