## Context

TankWar currently has a PRD and no long-lived specs. The user's goal is to learn frontend, backend, database, and realtime architecture through staged delivery rather than building the complete MVP in one pass. Because Spectra changes are archived after completion, archived proposals are not a stable primary context source for later phases.

## Goals / Non-Goals

**Goals:**

- Create a long-lived `tank-game-roadmap` spec as the shared basis for later phase proposals.
- Define Proposal 1 through Proposal 5 sequencing, learning focus, completion standards, and handoff rules.
- Separate the responsibilities of PRD source material, roadmap spec, domain specs, active changes, and archived changes.
- Ensure later proposals can understand prior phase outcomes through current specs and the current codebase.

**Non-Goals:**

- Do not create or modify runtime game code.
- Do not decide the full React component tree, Socket.IO event payload details, database schema, or Zeabur configuration.
- Do not convert the PRD into a complete product specification.
- Do not require every small implementation phase to map one-to-one to a proposal; proposals are grouped by architecture capability.

## Decisions

### Long-lived roadmap spec owns phase sequencing

The roadmap belongs in `openspec/specs/tank-game-roadmap/spec.md`, not in the PRD, a loose note, or a one-time change artifact. Specs are Spectra's current truth. Archived changes are history and are not suitable as the primary source for later phase context.

The rejected alternative is having each proposal read the previous archived proposal. That would force each later change to reconstruct what became current behavior from historical records.

### Phase handoff lives inside roadmap

Each phase's status, delivered outcomes, dependencies, and handoff notes live in the roadmap spec. Handoff content describes facts that the next proposal relies on, such as the frontend being able to produce `PlayerInput` or a `GameState` shape being ready for Socket.IO testing.

The rejected alternative is a standalone `handoff.md`. That adds another durable location that can drift from the roadmap.

### Proposals reference current specs instead of archived changes

Later proposals reference the roadmap phase and relevant current domain specs. Archive can be used for historical context, but current specs and code define present behavior.

The rejected alternative is appending each phase status to the PRD. The PRD is product direction source material, not Spectra's current truth.

### Domain specs are created only when a phase delivers behavior

This change creates only `tank-game-roadmap`. Future domain specs such as `frontend-game`, `realtime-server`, `room-game-loop`, `match-records`, and `deployment` are created by the phase proposals that define behavior in those domains.

The rejected alternative is creating all domain specs now. That would freeze details before the staged learning work has established them.

## Implementation Contract

After this change is applied, a reviewer can confirm the following behavior in Spectra artifacts:

- The `tank-game-roadmap` capability defines proposal groups: `build-local-react-game`, `add-node-socket-server`, `add-room-server-game-loop`, `add-match-records`, and `deploy-zeabur`.
- Each proposal group has learning focus, completion standards, dependencies, and handoff notes.
- The roadmap requires later proposals to reference roadmap phases and current domain specs; archived proposals are historical context only.
- The roadmap requires phase completion to update current specs and write handoff back into the roadmap.
- The scope excludes runtime implementation, Socket.IO event contracts, database schema, and deployment configuration.

Acceptance criteria:

- spectra analyze define-tankwar-learning-roadmap reports no Critical or Warning findings after fixes.
- spectra validate define-tankwar-learning-roadmap succeeds.
- The delta spec for tank-game-roadmap contains testable SHALL/MUST requirements with scenarios.
- tasks.md contains concrete artifact-only tasks and does not instruct implementation of game code.

## Risks / Trade-offs

- [Risk] Roadmap becomes too detailed and heavy → Mitigation: record only phase, learning focus, completion standards, and handoff, not every implementation task.
- [Risk] Roadmap becomes too abstract for later proposals → Mitigation: every phase contains `Depends On`, `Delivered`, and `Handoff To Next Phase`.
- [Risk] Domain specs are created too early → Mitigation: this change creates only the roadmap capability; domain specs are created by their phase proposals.
- [Risk] Archive is mistaken for current truth → Mitigation: roadmap requirements state that later proposals use current specs and codebase as primary context.
