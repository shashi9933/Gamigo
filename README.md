# Gamito Arcade Hub (`Gamigo`)

A zero-ops, mobile-first real-time multiplayer social arcade featuring **35 games** across 5 collections, **AI bots**, **Community Channels & Player Clubs**, **Live LFG Room Cards**, and **Voice Chat** — built as a single TypeScript repository deployed to **Cloudflare Workers** using **SQLite-backed Durable Objects** (`PartyServer`) and a **React 19 + Vite 8 PWA** client.

---

## 35 Games Live Across 5 Collections

| Collection | Games |
| --- | --- |
| **Social Deduction (5)** | **Imposter** (Words / Question / Image modes), **Spyfall**, **Werewolf**, **Mafia**, **Codewords** (5×5 Spymaster grid) |
| **Card & Bluff Tables (8)** | **UNO**, **Poker** (`NLHE` / `PLHE` / `FLHE` / `PLO` / `Short Deck`), **Bluff (Cheat)**, **Teen Patti**, **Blackjack 21**, **Court Bluff** (*Coup*), **Callbreak**, **Gin Rummy** |
| **1v1 Strategy (11)** | **Chess Blitz** (`chess.js`), **Checkers**, **Othello**, **Battleship**, **Mancala**, **Carrom Striker**, **Tank Blitz** (*Pocket Artillery*), **Connect 4**, **Tic-Tac-Toe** (`Classic` & `Ultimate`), **Dots & Boxes**, **RPS Showdown** |
| **Board & Party (6)** | **Ludo**, **Snakes & Ladders**, **Scribble**, **Dominoes**, **Draw Chain** (*Gartic Phone*), **Mind Sync** (*Wavelength*) |
| **Word & Puzzle (5)** | **Wordle Party** (`4–7` letters), **Crossword** (`5×5` / `7×7` / `9×9`), **NYT Crossplay**, **Categories** (*Name Place Animal Thing*), **Group 4** (*Connections*) |

---

## Key Platform Features

### Multiplayer Rooms & Solo AI Bots
- **Zero-Friction Guest Play**: 6-character room codes, shareable URLs (`?room=CODE`), QR invites, WhatsApp invite sharing, and `localStorage` guest profiles with custom avatars & career stats.
- **Switch Games Seated**: Switch between all **35 games** inside the same lobby while tracking session scores, career XP, streaks, coins, and global leaderboards.
- **Bots & Turn Resilience**: Play Solo vs AI Bots in 1 tap from the home sheet, add bots to any seat, automatic AI takeover on disconnect, spectator queue, kick/host-transfer controls, and configurable timers (`10s / 15s / 30s / 60s / Unlimited`).
- **Voice & Reactions**: WebRTC peer voice chat toggles, floating emoji reactions, in-room chat drawer, synthesized Web Audio SFX, Vibration haptics, and 6 board arena themes (**Violet Lounge**, **Sky Dream**, **Cyber Cyan**, **Emerald Jade**, **Sunset Rose**, **Frosted Pearl**).

### Community Lounge, LFG & Player Clubs
- **Public Category Channels**: `#general-lounge`, `#social-deduction`, `#card-tables`, `#1v1-arena`, and `#party-word`.
- **Interactive LFG Room Cards**: Publish open tables into channels with **Auto-Join** or **Request & Accept** seat approval, requester win/streak previews, and live full/closed status sync.
- **Looking for Game (LFG) Status**: Solo players mark themselves Ready to Play by category so waiting hosts can send one-click room invites.
- **Persistent Clubs / Squads**: Create open or approval-gated clubs with member rosters and pending request approvals.

### Anti-Repeat Content Engine
- Rooms track played words, locations, crosswords, Codenames grids, Mind Sync spectrums, Categories letters, and Group 4 puzzles via `usedContentHistory` (`_exclude`) so content does not repeat back-to-back within a session.

---

## Architecture

- **Single-Deploy Cloudflare Worker (`wrangler.jsonc`)**:
  - Serves the compiled React PWA (`dist/client`) directly via Workers Static Assets (`ASSETS` binding) with zero CORS overhead.
  - Routes `/parties/*` and `/api/*` through `server/index.ts` first (`run_worker_first`).
- **Real-Time Rooms & Social Hub (`PartyServer`)**:
  - `ArcadeRoom` extends `Server` (`partyserver`) with **WebSocket Hibernation** (`hibernate: true`), embedded **SQLite** persistence (`room_state`), and **Durable Object Alarms** (`onAlarm`) for authoritative turn timers and bot pacing.
  - Hub Durable Object manages public room directories, friend signals (`room_invite`, `join_request`, `join_accepted`), global leaderboards, channels, LFG statuses, and clubs.
- **Per-Player State Projection (`GameModule`)**:
  - Every game implements the pure TypeScript `GameModule` contract (`init`, `validateAction`, `applyAction`, `onTimeout`, `sanitizeForPlayer`, `getBotAction`) in `shared/engine.ts`.
  - The authoritative server holds `MasterState` and projects hidden cards, Spymaster keys, secret words, or roles per `viewerId`.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, `vite-plugin-pwa`, `lucide-react`, `qrcode.react` |
| **Realtime Client** | `partysocket`, WebRTC voice audio, Web Audio API SFX, Vibration API haptics |
| **Worker & Rooms** | Cloudflare Workers, `partyserver` (`ArcadeRoom` + Hub SQLite Durable Objects), `valibot` |
| **Game Engines** | `@pokertools/evaluator`, `chess.js`, Web Crypto RNG (`crypto.getRandomValues`) |
| **Testing** | Vitest |

---

## Project Structure

```text
Gamito/
├── wrangler.jsonc                 # Cloudflare Worker, Durable Objects & static assets config
├── package.json                   # Scripts & dependencies
├── tsconfig.json                  # TypeScript config with @shared/* and @client/* aliases
├── vite.config.ts                 # Vite + React + Tailwind v4 + VitePWA
├── vitest.config.ts               # Vitest configuration
├── shared/
│   ├── engine.ts                  # GameId union (35 games) & GameModule interface
│   ├── protocol.ts                # Shared WebSocket/HTTP schemas & Valibot validation
│   ├── random.ts                  # Web Crypto RNG & Fisher-Yates shuffle
│   ├── stats.ts                   # Career XP tiers, ranks & per-game telemetry types
│   └── games/
│       ├── registry.ts            # Unified 35-game module registry & default configs
│       ├── engines.test.ts        # Core & Crossword engine tests
│       ├── phase1.test.ts         # Phase 1 games test suite
│       ├── phase2.test.ts         # Phase 2 strategy/board games test suite
│       ├── phase3.test.ts         # Phase 3 party/card/word games test suite
│       ├── phase4.test.ts         # Phase 4 Tank Blitz physics & bot test suite
│       └── <game>/                # Per-game isolated engine.ts, types.ts & dictionaries
├── server/
│   ├── index.ts                   # ArcadeRoom DO, Hub DO, LFG/Clubs/Social APIs & Worker fetch
│   └── hub.test.ts                # Server integration & social hub tests
└── client/
    ├── index.html
    ├── public/assets/games/       # Custom spotlight & 3D SVG/JPG card posters for all 34 games
    └── src/
        ├── App.tsx                # App shell, lazy board switcher & room/profile state
        ├── hooks/                 # useRoom (PartySocket), useVoiceChat, useDashboard
        ├── services/              # Community Lounge, Friends, Stats & Audio controllers
        ├── views/                 # Home (Hub & Lounge), Lobby, Stats, Friends, Profile
        ├── components/dashboard/  # Collections, Recommended carousel, CommunityLounge, Modals
        └── boards/                # 35 lazy-loaded interactive game boards
```

---

## Local Development

### Prerequisites
- Node.js `>= 24` and npm

### Setup & Run
```bash
npm install
```

Run the Cloudflare Worker backend (`:8787`) and Vite frontend dev server (`:5173`) in two terminals:

```bash
# Terminal 1 — PartyServer Durable Objects + Worker
npm run dev:server

# Terminal 2 — Vite React PWA client (proxies /parties and /api to :8787)
npm run dev:client
```

> Or build once (`npm run build`) and run `npm run dev:server` to serve the full production PWA + Worker directly on `http://127.0.0.1:8787`.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev:server` | Start local Cloudflare Worker & Durable Object dev server (`wrangler dev`) |
| `npm run dev:client` | Start Vite dev server on `http://localhost:5173` |
| `npm run typecheck` | Run TypeScript typechecking (`tsc --noEmit`) |
| `npm test` | Run Vitest unit & engine test suites (`vitest run`) |
| `npm run build` | Build production client bundle into `dist/client` (`vite build`) |
| `npm run deploy` | Build client and deploy Worker + assets (`vite build && wrangler deploy`) |

---

## Deployment (Cloudflare Workers)

### Option A — CLI Deploy
```bash
npx wrangler login
npm run deploy
```

### Option B — Cloudflare Workers Git Integration
1. In the Cloudflare Dashboard, open **Workers & Pages → Create → Workers → Import a repository**.
2. Select your repository (`main` branch).
3. Configure build settings:
   - **Build command:** `npm run build`
   - **Deploy command:** `npx wrangler deploy`
4. Verify health after deploy at `GET /api/health` (`{"ok":true,"service":"gamito-arcade-hub"}`).

> **Note:** `package-lock.json` is excluded in `.gitignore` so Linux CI builds install native optional dependencies (`@rolldown/binding-linux-x64-gnu`, `@tailwindcss/oxide-linux-x64-gnu`, `@cloudflare/workerd-linux-64`) cleanly when developing on Windows.

---

## License

[MIT](LICENSE)
