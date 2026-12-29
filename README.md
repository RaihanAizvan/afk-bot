# afk-bot

A Minecraft AFK bot manager with a Node.js backend (Express + Socket.IO + mineflayer) and a React/Vite dashboard.

## Features

- **Professional dashboard** with sidebar navigation (Overview, Event Stream, Profiles), fleet stat cards, status filters, toast notifications, and responsive layout
- Start one or more mineflayer bots on a target Minecraft server
- **Custom-named bot clusters & saved profiles** (persisted to `data/profiles.json`): click **Add Bot** to create each instance and give it its own custom name, then deploy the whole cluster in one click. Also supports bulk paste / `Base_1..Base_10` generation with editable rows (up to 20 per profile). Legacy single-username profiles are migrated automatically.
- **Bulk controls**: stop all, restart all, and per-bot restart
- **Command history** (arrow up/down, saved per bot in the browser) and **custom macros** for one-click commands
- **Rich Minecraft chat rendering**: colors, bold/italic/underline, clickable links/commands, and hover tooltips from chat components (plus legacy `§` formatting)
- **Event console**: search, type filter, follow/pause, clear view, and export, backed by a server-side log buffer so recent events load immediately on page open
- Real-time status (online/offline/error, health, food, position with copy), per-bot session logs, and chat/command sending
- Auto-reconnect with configurable delay; manual stop disables reconnect

## Project structure

```text
.
├── index.js              # Backend API + Socket.IO + mineflayer bot manager
├── package.json
├── data/                 # Saved profiles (created at runtime, gitignored)
└── frontend/             # React (Vite) dashboard
    ├── src/
    └── package.json
```

## Requirements

- Node.js 18+ (20+ recommended)
- npm

## Local development

### 1) Install dependencies

```bash
npm install
cd frontend && npm install
```

### 2) Start the backend

```bash
npm start
```

Backend runs on `http://localhost:3000` by default.

### 3) Start the frontend (dev mode)

In another terminal:

```bash
cd frontend
npm run dev
```

Vite will print the local URL (usually `http://localhost:5173`).

## Production build (single service)

Build the frontend, then run the backend. The backend serves `frontend/dist` automatically when it exists.

```bash
cd frontend
npm run build
cd ..
npm start
```

Open `http://localhost:3000`.

## Configuration

Environment variables:

- `PORT` - backend port (default: `3000`)
- `MAX_BOTS` - max concurrent bots (default: `10`)
- `MAX_PROFILES` - max saved profiles (default: `50`)
- `MAX_BOTS_PER_PROFILE` - max usernames in one profile roster (default: `20`)
- `BOT_STAGGER_MS` - delay between bot logins when deploying a roster (default: `250`)
- `RECONNECT_DELAY_MS` - reconnect delay after disconnect (default: `5000`)
- `LOG_BUFFER_SIZE` - retained log entries per bot and globally (default: `200`)

Frontend (optional):

- `VITE_API_URL` - backend URL (defaults to `http://localhost:3000` in dev, same origin in production)

## API

### Bots

- `POST /start` - `{ host, port?, username, version?, auth?, viewDistance? }` or `{ profileId }`
- `POST /start-profiles` - start every bot in every saved profile (or `{ profileId }` for one)
- `POST /profiles/:id/start` - start all bots in a profile's roster (optional `{ usernames: [...] }` to pick a subset)
- `POST /stop` - `{ id }`
- `POST /stop-all` - stop every bot
- `POST /restart` - `{ id }`
- `POST /restart-all` - restart every active bot
- `POST /command` - `{ id, cmd }`
- `GET /bots` - current bot state
- `GET /logs?limit=100` - recent global logs
- `GET /bots/:id/logs?limit=100` - recent logs for one bot
- `GET /health` - health/status info

### Profiles

- `GET /profiles` - list saved profiles
- `POST /profiles` - `{ name, host, port?, bots: [usernames], version?, auth?, viewDistance? }` (legacy `username` still accepted)
- `PUT /profiles/:id` - update profile fields
- `DELETE /profiles/:id` - delete profile

### Socket.IO

- `bots` - full state snapshot (on connect and on changes)
- `log` - global log entry
- `log:<id>` - log entry for a specific bot

## Notes / limitations

- Bots default to offline-mode auth. Use only on servers where you have permission.
- Bot runtime state is in-memory (restarting the backend clears active bots); saved profiles persist on disk.
- No authentication is built into the dashboard/API; do not expose it publicly without adding auth and restrictions.
- The UI uses Tailwind via CDN for simplicity.

## Quick sanity check

```bash
node --check index.js
npm test
cd frontend && npm run lint && npm run build
```
