## ADDED Requirements

### Requirement: Roadmap Records Phase 7 Zeabur Deployment Completion

The roadmap SHALL record `deploy-zeabur` as the completed Phase 7 deployment change after the Zeabur MVP deployment is implemented and validated. The recorded Phase 7 behavior MUST state that the public Zeabur service serves the built app, supports online lobby/staging/multiplayer gameplay, preserves recent match records through `MATCH_RECORDS_FILE` on persistent storage, exposes health and Socket.IO validation paths, and hands off to post-MVP enhancements from a deployed MVP baseline.

#### Scenario: Phase 7 roadmap row becomes completed

- **WHEN** `deploy-zeabur` is completed and archived
- **THEN** the Phase 7 roadmap row records status completed
- **THEN** the Delivered column identifies Zeabur deployment configuration, production build/start, persistent match-record storage, health checks, public Socket.IO validation, and browser multiplayer validation
- **THEN** the Handoff To Next Phase column states that the MVP is online and ready for post-MVP enhancements

#### Scenario: Roadmap records deployment current spec

- **WHEN** `deploy-zeabur` is completed and archived
- **THEN** the roadmap identifies `openspec/specs/deployment/spec.md` as the current deployment source of truth
- **THEN** later deployment, scaling, domain, database, or operations proposals read the deployment spec before changing production behavior
- **THEN** later agents do not infer deployment behavior only from archived `deploy-zeabur` artifacts

#### Scenario: Roadmap timeline records online validation

- **WHEN** `deploy-zeabur` is completed and archived
- **THEN** the roadmap timeline records the deployment completion date
- **THEN** the timeline entry identifies public Zeabur URL validation, health check validation, Socket.IO smoke validation, persistent match-record configuration, browser lobby/staging/gameplay validation, and disconnect cleanup validation

#### Scenario: Roadmap records canonical URL cleanup handoff

- **WHEN** `deploy-zeabur` is completed and archived
- **THEN** the roadmap records `https://tankwar-persistent.zeabur.app` as the validated volume-backed play URL at archive time
- **THEN** the roadmap records `https://tankwar.zeabur.app` as a legacy direct-deploy URL that does not represent the persistent-storage baseline
- **THEN** the roadmap hands off a follow-up proposal to move the canonical `tankwar.zeabur.app` URL to the volume-backed service and remove or disable the legacy non-volume service

#### Scenario: Roadmap records stale validation room cleanup handoff

- **WHEN** `deploy-zeabur` is completed and archived
- **THEN** the roadmap records that public deployment validation left a stale test room/player visible in the lobby (`Persistent Vertical 178134569453` / `Persist A`)
- **THEN** the roadmap states that the stale room/player is validation residue, not an expected clean-lobby baseline
- **THEN** the roadmap hands off a follow-up proposal to clean current deployment residue and harden host leave, browser close, disconnect, return-to-lobby, and stale room cleanup behavior

#### Scenario: Post-MVP boundaries remain explicit

- **WHEN** Phase 7 is recorded as completed
- **THEN** the roadmap states that authentication, custom domain automation, database-backed records, Redis or Socket.IO adapter scaling, multi-instance room state, and map marketplace behavior remain post-MVP work
- **THEN** Phase 7 completion does not require those post-MVP capabilities
