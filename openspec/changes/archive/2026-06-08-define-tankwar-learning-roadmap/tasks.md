## 1. Roadmap Spec

- [x] 1.1 Establish the roadmap contract so Roadmap Owns Phase Sequencing and Long-lived roadmap spec owns phase sequencing are satisfied; `openspec/specs/tank-game-roadmap/spec.md` must list proposal groups 0 through 5, each group's learning focus, and each group's completion standard, verified by content review confirming the sequence from `define-tankwar-learning-roadmap` through `deploy-zeabur`.
- [x] 1.2 Establish the phase handoff contract so Roadmap Records Phase Handoff and Phase handoff lives inside roadmap are satisfied; every proposal group must include Status, Depends On, Delivered, and Handoff To Next Phase fields, verified by content review confirming completed phases provide usable handoff context for the next phase.
- [x] 1.3 Establish the proposal context contract so Proposals Reference Current Specs and Proposals reference current specs instead of archived changes are satisfied; the roadmap must require later proposals to reference the roadmap phase and current domain specs, verified by content review confirming archived changes are historical context only.
- [x] 1.4 Establish the artifact responsibility map so Roadmap Separates Artifact Responsibilities is satisfied; the roadmap must define responsibility boundaries for PRD source material, roadmap spec, domain specs, active changes, and archived changes, verified by content review confirming each information type has one primary destination.
- [x] 1.5 Establish the incremental domain spec contract so Domain Specs Are Added Incrementally and Domain specs are created only when a phase delivers behavior are satisfied; the roadmap must list `frontend-game`, `realtime-server`, `room-game-loop`, `match-records`, and `deployment` as future domain specs, verified by content review confirming this change does not require any runtime domain spec.

## 2. Spectra Verification

- [x] 2.1 Verify the roadmap artifacts are accepted by Spectra; `spectra analyze define-tankwar-learning-roadmap` must report no Critical or Warning findings, verified by CLI output confirming proposal, design, tasks, and tank-game-roadmap spec are consistent.
- [x] 2.2 Verify the change can enter the apply workflow; `spectra validate define-tankwar-learning-roadmap` must succeed, verified by CLI output confirming the change artifacts pass Spectra validation.
