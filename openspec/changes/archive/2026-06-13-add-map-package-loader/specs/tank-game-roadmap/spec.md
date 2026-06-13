## ADDED Requirements

### Requirement: Roadmap Records Phase 5.6 Map Package Loader

The roadmap SHALL record `add-map-package-loader` as a Phase 5.6 enhancement after the completed Phase 5.5 multiplayer map selection work and before planned Phase 6 match records. The recorded Phase 5.6 behavior MUST state that map definitions are loaded from validated static map packages, that the four existing maps are preserved as starter packages, and that later phases inherit the map package contract instead of the former hard-coded TypeScript catalog contract.

#### Scenario: Roadmap inserts Phase 5.6 before match records

- **WHEN** `add-map-package-loader` is completed and archived
- **THEN** the roadmap table records Phase 5.6 after `add-multiplayer-map-selection-new-maps`
- **THEN** the roadmap table keeps `add-match-records` after Phase 5.6
- **THEN** the Phase 6 handoff identifies the validated map package catalog as a completed prerequisite

#### Scenario: Required current specs include map package loader

- **WHEN** `add-map-package-loader` is completed and archived
- **THEN** the Required Current Specs By Phase table lists `openspec/specs/map-package-loader/spec.md` for Phase 6
- **THEN** the Required Current Specs By Phase table lists `openspec/specs/map-package-loader/spec.md` for Phase 7
- **THEN** later agents read map package behavior from the current spec instead of deriving it from archived artifacts

#### Scenario: Roadmap records starter maps and extensibility boundary

- **WHEN** later agents read the roadmap before Phase 6 or Phase 7
- **THEN** the roadmap states that training-yard, crossfire, fortress-grid, and split-field are required starter map packages
- **THEN** the roadmap states that valid additional static map packages can extend the map catalog without changing a hard-coded MapId union
- **THEN** the roadmap states that user-uploaded maps, map marketplace behavior, and map editor behavior remain outside Phase 5.6

##### Example: Phase 5.6 ordering

| Order | Proposal Group | Status | Handoff |
| ----- | -------------- | ------ | ------- |
| 5.5 | add-multiplayer-map-selection-new-maps | completed | four starter maps, Create Room starting map selection, map-cycle map-vote |
| 5.6 | add-map-package-loader | completed after archive | validated static map packages and shared map registry |
| 6 | add-match-records | planned | persist ranked multiplayer results including package-backed endingMapId |
