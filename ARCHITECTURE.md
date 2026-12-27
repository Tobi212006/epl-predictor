# Architecture Overview

**EPL Tactical Intelligence / PITCH//IQ** uses a dual-runtime local bridge combining an **Express + Vite TypeScript** server (`server.ts`) with a persistent **Python 3.10** quantitative RPC worker (`backend/worker.py`) backed by **SQLite** (`data/epl_tactical.db`).

---

## System Topology

```text
Browser SPA (React 19 + R3F Three.js + Recharts + Zustand + Web Worker)
   │
   ├── HTTP /api/v1/* (JSON, Zod-validated, Rate-limited)
   ▼
Express Server (server.ts, Port 3000)
   ├── POST /api/v1/analyst/chat ──► @google/genai (gemini-4-hydrogen, Server-Side GEMINI_API_KEY)
   ├── Static / Vite Middleware
   └── JSON-Lines Stdio RPC Bridge (PythonEngineBridge)
          ▼
Python Worker (backend/worker.py)
   ├── backend/providers.py       ──► ESPN Public eng.1 / football-data.org v4 / Demo seed
   ├── backend/model_engine.py    ──► Time-Decayed Poisson + Dixon-Coles + Sequential Club Elo
   ├── backend/tactical_builder.py──► Canonical 5-phase shapes & formation coordinates
   └── backend/repository.py      ──► SQLite (14 normalized tables, WAL mode)
```

---

## Frontend Architecture (`/src`)

- **Theme & Styling**: `src/index.css` defines the **Midnight Stadium** palette (`#080D16` obsidian canvas, `#0F1A2B` inset, `#15243A` elevated surface, `#253650` hairlines, `#C6FF38` volt primary accent, `#00D9FF` cyan analytics accent, `#F4F7FA`/`#94A3B8` ink). Official club hex colors are centralized in `src/lib/clubColors.ts` and scoped exclusively to club badges, match cards, charts, and 3D kit jerseys.
- **Routing & Code Splitting**: `src/App.tsx` wraps routes inside `AppShell` (`Sidebar` + `CommandPalette` `⌘K`) and mounts all 12 workspaces plus legacy deep links (`/fixtures`, `/match-flow`, `/intelligence`, `/manager-dna`, `/manager-clash`, `/what-if`, `/methodology`).
- **Simulation Engines (`/src/engine`)**:
  - `prng.ts`: Deterministic `Mulberry32` PRNG + seeded Poisson sampler.
  - `poisson.ts`: TypeScript mirror of `model_engine.py` ensuring exact `1.0000` 1X2 normalization for interactive Web Worker runs.
  - `matchSimulator.ts`: Seeded 181-tick 90-minute match timeline (22 players + 3D ball trajectory + events) driving `<MatchArena3D />` and `<MatchArena2DFallback />`.
  - `seasonMonteCarlo.ts` & `workers/seasonSim.worker.ts`: Off-main-thread Web Worker simulating 100–5000 remaining-season runs.
- **3D Rendering & Graceful Fallbacks**:
  - `components/hero/StadiumHeroCanvas3D.tsx`: Procedural Three.js night stadium hero with `ErrorBoundary`, WebGL detection, software-GL awareness, and reduced-motion static card fallback (`CinematicStadiumHero.tsx`).
  - `components/simulation/MatchArena3D.tsx`: R3F interactive arena with 5 camera presets (`Broadcast`, `Tactical High`, `Home Box`, `Away Box`, `Touchline`) and automatic `MatchArena2DFallback`.

---

## Security & Hardening

- **Server-Side Secrets**: `GEMINI_API_KEY`, `FOOTBALL_DATA_API_KEY`, and `ADMIN_API_TOKEN` live exclusively in `server.ts` `process.env` — zero client exposure or browser API key UI.
- **Fail-Closed Admin Mutations**: In production, tactical snapshot writes return HTTP 503 when `ADMIN_API_TOKEN` is not configured; an incorrect or missing bearer token returns HTTP 401. Local development may run without the token.
- **Data Freshness Lifecycle**: provider syncs older than six hours are reported as `stale`; on startup, the service refreshes missing/stale data, schedules a full provider sync every six hours, and polls the lightweight scoreboard every five minutes while the instance is awake. Manual and scheduled full refreshes share one in-flight job.
- **Provider Refresh Protection**: Public provider refresh is rate-limited to one request per client every two minutes; it does not expose the server-side admin secret. Render proxy forwarding is trusted for client IP identification.
- **Validation & Rate Limiting**: Express enforces `180 req/min` per-IP sliding-window rate limits on `/api/*`, plus tighter per-client limits of one provider refresh every two minutes and one live scoreboard tick every 15 seconds. `X-Content-Type-Options: nosniff`, strict integer bounds (`parseStrictInt`), Zod schema validation (`TeamPairSchema`, `AnalystChatRequestSchema`), and sanitized analyst prompts are also applied.
