# Gamigo

A lightweight, zero-ops, mobile-first multiplayer arcade platform for **UNO**, **Poker**, and **Wordle** — built as a single TypeScript repository deployed to a single **Cloudflare Worker** using **SQLite-backed Durable Objects** (`PartyServer`) and a **React + Vite PWA** client.

---

## Architecture

- **Single-Deploy Cloudflare Worker (`wrangler.jsonc`)**:
  - Serves the compiled React PWA (`dist/client`) directly via Workers Static Assets (`ASSETS` binding) with zero CORS overhead.
  - Routes `/parties/*` and `/api/*` through `server/index.ts` first (`run_worker_first`).
- **Real-Time Rooms (`PartyServer` + `PartySocket`)**:
  - `ArcadeRoom` extends `Server` (`partyserver`) with **WebSocket Hibernation** (`hibernate: true`), embedded **SQLite** persistence (`room_state`), and **Durable Object Alarms** (`onAlarm`) for authoritative turn timers and AI bot turns.
  - Client reconnects automatically via `PartySocket` and requests a full `state_sync` on `visibilitychange`.
- **Per-Player State Projection (`GameModule`)**:
  - Every game implements a pure TypeScript `GameModule` contract (`init`, `validateAction`, `applyAction`, `onTimeout`, `sanitizeForPlayer`) in `shared/engine.ts`.
  - The room server holds authoritative `MasterState` and projects hidden information (private hands, decks, secret words) per `viewerId` before sending updates.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, `vite-plugin-pwa`, `lucide-react`, `qrcode.react` |
| **Realtime Client** | `partysocket`, Web Audio API synthesized SFX, Vibration API haptics |
| **Worker & Rooms** | Cloudflare Workers, `partyserver` (`ArcadeRoom` SQLite Durable Object), `valibot` |
| **Poker Math** | `@pokertools/evaluator` + `crypto.getRandomValues()` Fisher-Yates shuffle |
| **Testing** | Vitest |

---

## Features

### Shared Lobby & Platform Shell
- **Instant Guest Joining**: 6-character room codes, shareable URLs (`?room=CODE`), QR code invite modal, and `localStorage` guest profiles (nickname, emoji avatar, color).
- **Room Switching Without Leaving**: Host can switch between **UNO**, **Poker**, and **Wordle** while keeping players seated and tracking a **Session Party Leaderboard**.
- **Seat & Host Controls**: 2–10 seats, **Spectator Mode**, AI Bots (`+ Bot`), automatic bot takeover on disconnect, host pause/resume, kick, and host transfer.
- **Turn Timers & Social Layer**: `10s / 15s / 30s / 60s / Unlimited` timers, collapsible chat drawer, preset banter chips, floating emoji reactions, and sound toggles.
- **4 Mobile-First Themes**: **Obsidian Glass**, **Emerald Lounge**, **Clean Paper**, and **Colorblind Pro** (adds unique symbols on UNO cards and Wordle tiles).

### UNO (`shared/games/uno/`)
- Full 108-card deck (`0–9`, Skip, Reverse, Draw Two, Wild, Wild Draw Four) with automatic discard-to-draw reshuffling.
- Official **2-player Reverse rule** (Reverse acts as Skip when 2 players remain).
- Mandatory **`UNO!`** call & opponent **`CATCH!`** (`+2` penalty).
- **Wild +4 Bluff Challenge** (`+4` to bluffer if caught, `+6` to failed challenger).
- Toggleable house rules:
  - **Stacking**: `off` | `standard` (`+2` on `+2`, `+4` on `+4`) | `chaos` (`+4` allowed on `+2`)
  - **7-0 Rule**: `0` rotates all hands; `7` swaps hands with a chosen player
  - **Jump-In**: Play an exact duplicate card out of turn
  - **Draw Rule**: `draw_one` vs `draw_until_playable`
  - **Chaos Cards**: `discard_all` (discard all of color) and `targeted_draw2`
  - **Match Format**: Single round vs `200` / `500` point scoring, plus `5–10` starting hand size

### Poker (`shared/games/poker/`)
- **Variants**: Texas Hold'em (`nlhe`, `plhe`, `flhe`), Omaha (`plo`, exact 2 hole + 3 board cards), and Short Deck 6+ (`short_deck`, Flush > Full House and `A-6-7-8-9` wrap straight).
- **Formats**: Cash Game (fixed blinds + rebuy/top-up) and Tournament Mode (blind escalation every N hands).
- **Complete Table Rules**: Rotating Dealer, Small/Big Blinds (including **2-player Heads-Up rule** where Dealer = Small Blind and acts first pre-flop), Ante, UTG Straddle, minimum raise increments, multi-way **Side Pot splitting**, clockwise odd-chip distribution, **Run-It-Twice**, **Rabbit Hunting**, **Muck / Show Cards**, and **Time Bank**.
- **Beginner Aids**: Live **Hand Strength Label** and Hand Rankings cheat-sheet drawer.

### Wordle Multiplayer (`shared/games/wordle/`)
- **Modes**: **Group Race**, **Battle Royale** (wrong-guess HP drain + round elimination), **Turn-Based Co-op**, and **Custom Word Setter** (rotating human setter + optional clue).
- **Scoring & Dictionaries**: Exact two-pass duplicate-letter scoring, curated solutions + allowed guess sets for `4 / 5 / 6 / 7` letters.
- **Customizations**: `4–8` rows, Best-of-N (`1 / 3 / 5`), **Hard Mode**, **Blind Mode** (disables keyboard color hints), letter-hidden opponent progress mini-grids, and spoiler-free emoji grid sharing.

---

## Project Structure

```text
Gamito/
├── wrangler.jsonc                 # Cloudflare Worker + ArcadeRoom SQLite DO + static assets
├── package.json                   # Scripts & dependencies
├── tsconfig.json                  # TypeScript config with @shared/* and @client/* paths
├── vite.config.ts                 # Vite + React + Tailwind v4 + VitePWA
├── vitest.config.ts               # Vitest configuration
├── shared/
│   ├── engine.ts                  # Universal GameModule, Player, RoomSettings interfaces
│   ├── protocol.ts                # Shared WebSocket message types & Valibot schemas
│   ├── random.ts                  # crypto.getRandomValues RNG & Fisher-Yates shuffle
│   └── games/
│       ├── registry.ts            # Game module registry & default configs
│       ├── engines.test.ts        # Unit tests for Wordle, UNO, and Poker engines
│       ├── wordle/                # Wordle engine, types, and 4/5/6/7-letter word lists
│       ├── uno/                   # UNO engine and types
│       └── poker/                 # Poker engine, evaluator (@pokertools/evaluator), and types
├── server/
│   └── index.ts                   # PartyServer Durable Object (ArcadeRoom) & Worker fetch handler
└── client/
    ├── index.html
    ├── public/
    │   ├── manifest.json          # PWA manifest
    │   └── icon.svg
    └── src/
        ├── App.tsx                # Root app shell & URL room sync
        ├── main.tsx
        ├── theme/themes.css       # 4 CSS-variable themes & animations
        ├── hooks/useRoom.ts       # PartySocket connection & visibilitychange state sync
        ├── utils/profile.ts       # Guest profile localStorage persistence
        ├── utils/sound.ts         # Web Audio API synth & haptic feedback
        ├── components/
        │   ├── InviteModal.tsx    # QR code & 1-tap share modal
        │   └── SocialLayer.tsx    # Top bar, theme/sound toggles, reactions, chat drawer
        ├── views/
        │   ├── Home.tsx           # Create / Join room & profile editor
        │   └── Lobby.tsx          # Game picker, rules drawer, seat/bot manager, leaderboard
        └── boards/
            ├── WordleBoard.tsx
            ├── UnoTable.tsx
            └── PokerTable.tsx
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

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev:server` | Start local Cloudflare Worker & Durable Object dev server (`wrangler dev`) |
| `npm run dev:client` | Start Vite dev server on `http://localhost:5173` |
| `npm run typecheck` | Run TypeScript typechecking (`tsc --noEmit`) |
| `npm test` | Run Vitest unit tests (`vitest run`) |
| `npm run build` | Build production client bundle into `dist/client` (`vite build`) |
| `npm run deploy` | Build client and deploy Worker + assets (`vite build && wrangler deploy`) |

---

## Deployment (Cloudflare Workers Free Tier)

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
