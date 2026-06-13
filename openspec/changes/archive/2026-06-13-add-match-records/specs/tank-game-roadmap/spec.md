## ADDED Requirements

### Requirement: Roadmap Records Phase 6 Match Records Completion

The roadmap SHALL record `add-match-records` as the completed Phase 6 change after it is implemented and archived. The recorded Phase 6 behavior MUST state that completed server-authoritative multiplayer room matches are persisted once per match, recent match records are readable from the browser, and Phase 7 deployment depends on the current `match-records` spec.

#### Scenario: Phase 6 roadmap row becomes completed

- **WHEN** `add-match-records` is completed and archived
- **THEN** the Phase 6 roadmap row records status completed
- **THEN** the Delivered column identifies local match record persistence, recent match record realtime reads, and browser recent results display
- **THEN** the Phase 7 handoff references the current match records contract instead of archived Phase 6 artifacts

#### Scenario: Phase 7 required specs include match records

- **WHEN** `add-match-records` is completed and archived
- **THEN** the Required Current Specs By Phase table lists `openspec/specs/match-records/spec.md` for Phase 7
- **THEN** Phase 7 deployment work reads match-record persistence and recent-read behavior from that current spec
- **THEN** Phase 7 does not infer match-record behavior only from `server:match-ended` room payloads

#### Scenario: Phase 6 preserves deployment boundary

- **WHEN** Phase 6 match records are completed
- **THEN** Zeabur deployment remains planned for `deploy-zeabur` in Phase 7
- **THEN** Phase 6 does not require public URL binding, Zeabur service creation, database provisioning, persistent volume provisioning, or online multiplayer validation
- **THEN** Phase 6 provides the storage path contract that Phase 7 can configure for deployment

##### Example: Phase 6 to Phase 7 handoff

| Order | Proposal Group | Status after archive | Handoff |
| ----- | -------------- | -------------------- | ------- |
| 5.5 | add-multiplayer-map-selection-new-maps | completed | four-map catalog and map-cycle map-vote |
| 6 | add-match-records | completed | persisted recent multiplayer match records |
| 7 | deploy-zeabur | planned | deploy app with lobby, gameplay, and match records |
