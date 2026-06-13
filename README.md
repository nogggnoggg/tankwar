# TankWar

TankWar is a browser-based multiplayer tank battle game built with React, TypeScript,
Vite, Express, and Socket.IO. The project includes a local canvas game loop, a
server-authoritative multiplayer room loop, lobby/staging flows, static map packages,
recent match records, and Zeabur deployment configuration.

## Features

- Local practice mode with keyboard-controlled tank combat.
- Multiplayer lobby with player names, room creation, room list, staging, ready state,
  chat, and server player presence.
- Server-authoritative room gameplay for 4 to 6 players, with spectators for late joiners.
- Map package catalog loaded from `public/maps`.
- Recent match records persisted through a JSON repository.
- Production deployment support for a single Node.js service serving both the Vite app
  and Socket.IO endpoint.

## Tech Stack

- React 19
- TypeScript
- Vite
- Express
- Socket.IO
- Vitest

## Requirements

- Node.js 22 or newer
- npm

## Development

Install dependencies:

```bash
npm install
```

Run the Vite development server:

```bash
npm run dev
```

Run the realtime server directly for local Socket.IO development:

```bash
npm run serve:realtime
```

## Validation

Run the test suite:

```bash
npm test
```

Run TypeScript checks:

```bash
npm run typecheck
```

Build the production frontend and server bundle:

```bash
npm run build
```

Start the production server after building:

```bash
npm start
```

## Deployment

The project is configured for Zeabur with `zbpack.json`:

- Build command: `npm run build`
- Start command: `npm run start`

The Node server serves the built frontend from `dist`, exposes `/health`, and hosts the
same-origin Socket.IO endpoint. For persistent recent match records, set
`MATCH_RECORDS_FILE` to a path on a mounted persistent volume, such as:

```text
/data/match-records.json
```

See `docs/deployment/zeabur.md` for the current deployment notes and validation
checklist.

## Project Notes

This repository uses Spectra for spec-driven development. Current specs live under
`openspec/specs`, and archived changes live under `openspec/changes/archive`.
