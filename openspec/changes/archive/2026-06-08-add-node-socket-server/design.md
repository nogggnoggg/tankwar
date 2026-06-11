## Context

Phase 1.6 已經完成本機 React/Vite Canvas game、fullscreen gameplay shell、pre-match `roundsPerMap` 與 starting map selection、本機 map catalog、map-cycle flow、map voting，以及可序列化的 `MatchConfig`、`MapDefinition`、`MapVoteState`、`GameState` 契約。Roadmap Phase 2 的目標不是把 gameplay 改成 realtime，而是先建立 Node.js、Express、Socket.IO 的本機連線基礎，讓 Phase 3 可以在穩定的 connection lifecycle 與 event contract 上加入 rooms、input sync、server authoritative loop。

目前專案只有 Vite frontend scripts，沒有 backend server、Socket.IO dependencies、shared realtime event types 或 browser-visible connection status。Phase 2 需要新增這些基礎，同時保留 Phase 1.6 local-only gameplay 與測試方式。

## Goals / Non-Goals

**Goals:**

- 建立可從 Node.js 啟動的本機 Express + Socket.IO server。
- Server SHALL serve built React app assets and expose the Socket.IO endpoint from the same origin。
- Browser client SHALL connect to Socket.IO when served from the realtime server, show connection status, and remain usable when no server is available。
- Establish serializable event contracts for client hello, server welcome, connected client count, test message exchange, and Phase 1.6 setup snapshot.
- Verify at least two Socket.IO clients can connect, receive client-count updates, exchange a test message, and disconnect cleanly.
- Update `realtime-server` spec and `tank-game-roadmap` handoff so Phase 3 can reuse the Phase 2 contracts.

**Non-Goals:**

- 不實作 rooms、lobby、matchmaking、server authoritative game loop、input synchronization、game state broadcast。
- 不改寫 Phase 1.6 local gameplay 為 server-required flow；local-only Vite app remains valid for local development and tests。
- 不新增 database、match records、authentication、deployment settings、Zeabur configuration。
- 不建立 production hardening such as rate limiting, reverse proxy config, TLS, clustering, or session persistence。
- 不把 test message 當成 gameplay chat or room chat；它只是 Phase 2 connection proof。

## Decisions

### Use same-origin Express server for app and Socket.IO

Phase 2 SHALL add an Express server that serves built frontend assets and mounts Socket.IO on the same HTTP server. Same-origin serving avoids CORS complexity for the learning phase and creates a concrete target for the “local server serves the app” completion standard.

替代方案：只開 Socket.IO server，React 仍由 Vite dev server 提供。拒絕原因：這無法滿足 Phase 2 的 server-serves-app requirement，也會把初學階段的驗證拆成兩個 ports 與 CORS 設定。

### Keep Vite local development independent from realtime server

The existing `npm run dev`, `npm test`, and `npm run build` flows SHALL remain valid for local-only frontend work. If the app is opened from Vite without a Socket.IO server, the realtime UI SHALL show disconnected or unavailable status without blocking gameplay.

替代方案：讓 app 啟動時必須成功連上 Socket.IO。拒絕原因：這會破壞 Phase 1.6 的 local-only behavior and make frontend tests depend on backend availability before Phase 3.

### Define shared serializable realtime event contracts

Phase 2 SHALL create shared TypeScript event names and payload types used by both server and client. Payloads SHALL be plain JSON-compatible objects. The setup snapshot SHALL carry `roundsPerMap`, selected starting map id, and available map ids so Phase 3 can reuse those fields when room setup begins.

替代方案：在 server and client separately hard-code string event names and ad hoc payloads. 拒絕原因：event drift would make Phase 3 room/game-loop work fragile and hard to test.

### Limit Phase 2 events to connection proof and setup snapshot

The initial event set SHALL prove connection lifecycle and message exchange only. It SHALL NOT transport authoritative gameplay state, room membership, continuous player inputs, or match result data.

替代方案：在 Phase 2 預先設計 full gameplay event model。拒絕原因：rooms and server loop have not been designed yet; premature gameplay events would likely conflict with Phase 3.

### Test the server through real Socket.IO clients

Server verification SHALL use Socket.IO client instances against an actual local HTTP server bound to an ephemeral port. This catches integration failures in Engine.IO transport, event names, payload shapes, connect/disconnect behavior, and broadcast behavior.

替代方案：只 unit-test event helper functions. 拒絕原因：helper tests cannot prove two clients can connect and exchange Socket.IO messages through the runtime server.

## Implementation Contract

Behavior:

- A new realtime server command SHALL start a local Node.js process and print the listening URL or port.
- The realtime server SHALL serve the built React app from `dist` and expose the Socket.IO endpoint on the same origin.
- When a browser opens the app from the realtime server, the client SHALL attempt a Socket.IO connection and display connected or disconnected status.
- When the app is opened without the realtime server, local gameplay SHALL remain usable and the realtime UI SHALL show disconnected or unavailable status.
- On client connection, the server SHALL assign or expose a Socket.IO client id and broadcast the current connected client count.
- The client SHALL emit a hello event with a serializable setup snapshot containing `roundsPerMap`, selected starting map id, and available map ids.
- The server SHALL reply with a welcome event that includes the client id, connected client count, and server receipt of the setup snapshot.
- Two connected clients SHALL be able to exchange a test message through the server. The receiving event SHALL include sender client id, message text, and timestamp fields.
- On disconnect, remaining clients SHALL receive an updated connected client count.

Interface / data shape:

- Shared event constants SHALL include these semantic events or equivalent names: `client:hello`, `server:welcome`, `server:client-count`, `client:test-message`, `server:test-message`.
- `ClientSetupSnapshot` SHALL contain `roundsPerMap: number`, `selectedStartingMapId: MapId`, and `availableMapIds: MapId[]`.
- `ClientHelloPayload` SHALL contain `setup: ClientSetupSnapshot` and MAY contain a client version string.
- `ServerWelcomePayload` SHALL contain `clientId: string`, `connectedClients: number`, `serverTime: string`, and `setup: ClientSetupSnapshot`.
- `ServerClientCountPayload` SHALL contain `connectedClients: number` and serializable client id values.
- `ClientTestMessagePayload` SHALL contain `message: string` and `sentAt: string`.
- `ServerTestMessagePayload` SHALL contain `clientId: string`, `message: string`, `sentAt: string`, and `receivedAt: string`.
- Server startup helpers SHALL be importable for Vitest without binding a fixed port.

Failure modes:

- If frontend static assets are missing, the server SHALL fail with a clear startup or request error that names the missing build output rather than silently serving an empty page.
- If Socket.IO is unavailable from the browser, the client SHALL show disconnected or unavailable status and SHALL NOT throw an uncaught React runtime error.
- If a client sends an empty test message, the server SHALL ignore it or reject it without broadcasting an empty message; the chosen behavior SHALL be covered by tests.
- If a hello payload contains unsupported map ids or invalid rounds, the server SHALL not crash. It SHALL treat the payload as client-provided debug/setup data only in Phase 2.

Acceptance criteria:

- `npm test` passes with server integration tests using at least two Socket.IO client instances.
- `npm run build` passes and verifies frontend TypeScript integration with realtime client code.
- A realtime server command can serve the built app locally.
- Browser verification opens two tabs against the realtime server, confirms connected status/client count, and verifies a test message can be exchanged.
- `spectra analyze add-node-socket-server --json` reports zero Critical and Warning findings.
- `spectra validate add-node-socket-server` passes.

Scope boundaries:

- In scope: Express server, Socket.IO server setup, shared event types, browser client connection status, test message exchange, server integration tests, package scripts/dependencies, `realtime-server` spec, roadmap handoff update.
- Out of scope: rooms, gameplay synchronization, authoritative simulation, persistence, auth, deployment, production security hardening, match records.

## Risks / Trade-offs

- [Risk] Serving only built assets adds a build-before-server step. Mitigation: document and script the command path clearly, and verify with `npm run build` before browser smoke testing.
- [Risk] Realtime UI could distract from the fullscreen gameplay-first layout. Mitigation: keep the status compact and overlay-style, similar to existing HUD surfaces.
- [Risk] Event payloads could accidentally become gameplay contracts too early. Mitigation: name Phase 2 payloads as connection/setup/test-message contracts and explicitly exclude rooms/gameplay sync.
- [Risk] Socket.IO tests can be flaky if they depend on fixed ports or sleeps. Mitigation: bind server tests to an ephemeral port and wait for explicit events.
- [Risk] Missing static assets could produce confusing browser behavior. Mitigation: fail clearly when `dist` is absent or run build before server smoke verification.
