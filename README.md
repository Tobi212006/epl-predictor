# PITCH//IQ — EPL Tactical Intelligence (`2.0`)

**Football. Decoded.**

A 2026–27 English Premier League probabilistic prediction engine, Monte Carlo season simulator, 3D match arena, and interactive tactical workspace. Built with **React 19**, **TypeScript**, **Tailwind CSS v4**, **Three.js / React Three Fiber**, **Recharts**, **Zustand**, **Zod**, **Express (`server.ts`)**, **SQLite**, and a **Python 3.10** quantitative prediction backend.

---

## Core Workspaces

| Route | Workspace | Capability |
| :--- | :--- | :--- |
| `/` | **Command Center** | Procedural 3D Night Stadium Hero (with WebGL/2D fallback), collapsible matchweek slate selector, live EPL standings, form strip, and tactical quick-links |
| `/match-center/:fixtureId?` | **Match Center** | 1X2 probabilities (`1.0000` normalized), Over/Under 2.5, BTTS, expected goals, top scoreline matrix, feature attribution, observed boxscores, and passing network inspection |
| `/predictions` | **Prediction Engine** | Custom Head-to-Head Matchup Prediction Calculator (`POST /api/v1/matches/predict-pair`) plus filterable 38-matchweek fixture cards |
| `/tactical-lab` | **Tactical Lab** | 3D/2D tactical formation pitch, 9 interactive shape/pressing/tempo sliders, SVG Pass/Run/Press sketching, baseline vs custom deltas, and Zod-validated JSON + URL sharing |
| `/simulation` | **3D Match Arena** | Deterministic seeded (`Mulberry32`) 90-minute simulation in Three.js/R3F + 2D pitch fallback, 5 camera presets, broadcast HUD, and conditional match-flow scenarios |
| `/clubs` | **Club Intelligence** | All 20 2026–27 EPL clubs, home/away splits, head-to-head club comparator, manager DNA tactics, and What-If availability gating |
| `/players` | **Player Analytics** | Club-filtered 2026–27 ESPN rosters sorted by shirt number, attacking share, and defensive impact (`GK/DEF/MID/FWD`) |
| `/season-simulator` | **Season Simulator** | Dedicated Web Worker running `500–2500` seeded Monte Carlo simulations across remaining EPL fixtures with 20x20 finish probability heatmap |
| `/historical` | **Historical Analysis** | Completed `FINISHED` matchweek goal trends, 1X2 venue distributions, attack-vs-defense scatter plots, and Club Elo table |
| `/analyst` | **AI Football Analyst** | Server-side `@google/genai` (`gemini-4-hydrogen`) analyst strictly grounded in live SQLite standings, Elo, predictions, and manager profiles |
| `/model-performance` | **Model Performance** | Walk-forward out-of-sample benchmark (`Pure Poisson`, `Dixon-Coles`, `Elo + Dixon-Coles Hybrid`), Brier score, log loss, reliability bins, and Elo power rankings |
| `/settings` | **Settings & Feed** | WebGL graphics tier (`ultra | high | balanced | low | reduced_motion`), Focus Club, default simulation seed, followed clubs, and feed refresh |

---

## Local Development

```bash
# 1. Install JavaScript dependencies
npm install

# 2. Copy environment configuration (configure optional keys in .env)
cp .env.example .env

# 3. Start full-stack dev server (Express + Vite + Python RPC engine on port 3000)
npm run dev

# 4. Run automated tests (Vitest + Python unittest)
npm test

# 5. Typecheck, build production bundle, and start server
npm run lint
npm run build
npm start
```

### Environment Variables (`.env`)

- `GEMINI_API_KEY`: Server-side API key used exclusively by `POST /api/v1/analyst/chat` (`@google/genai` `gemini-4-hydrogen`). Never exposed to the browser.
- `DATA_PROVIDER`: `"auto"` (default, prioritizes live `espn-live` feed), `"espn"`, `"football-data"`, or `"demo"`.
- `FOOTBALL_DATA_API_KEY`: Optional token from [football-data.org](https://www.football-data.org/) for `DATA_PROVIDER="football-data"`.
- `DATABASE_PATH`: Path to SQLite database file (default `./data/epl_tactical.db`).
- `ADMIN_API_TOKEN`: Server-only bearer token for tactical snapshot edits. Required to enable snapshot writes in production; if missing, writes fail closed with HTTP 503. Manual provider refresh is separately rate-limited to one request per client every two minutes.

---

## Downloading, Exporting & Publishing

- **Download Source Code**: In AI Studio, use the project **Download / Export** menu to export the full repository ZIP (including `src/`, `backend/`, `server.ts`, `package.json`, and `Dockerfile`).
- **Deploy / Publish in AI Studio**: Configure `GEMINI_API_KEY` (and optional `FOOTBALL_DATA_API_KEY`) under **Settings -> Secrets**, then click **Deploy / Share** in AI Studio.
- **Self-Hosted Docker / Node Deployment**:
  1. Ensure **Node.js 20+** and **Python 3.10+** are present in the container (`Dockerfile` includes both).
  2. Run `npm install && npm run build`.
  3. Set environment variables (`NODE_ENV=production`, `PORT=3000`, `GEMINI_API_KEY`, `DATABASE_PATH`) and start with `npm start`.

---

## Data Freshness & Truth Commitments

- Full provider synchronization runs at service startup when the last successful sync is older than six hours, and repeats every six hours while the service remains running.
- Lightweight live scoreboard polling updates active scores and clocks; it is not counted as a full fixtures/standings refresh.
- The API reports `stale` when the full provider sync is older than six hours, even if the previous provider record was marked `fresh`.

## Truth & Calibration Commitments

- Probabilities strictly sum to `1.0000` across `1X2` (`prob_home + prob_draw + prob_away`) and `1.0000` across `Over/Under 2.5`.
- When official xG is absent from free live feeds (`ESPN eng.1` or `football-data.org` free tier), the backend runs honest **goals-based fallback** estimation and lowers prediction confidence rather than fabricating xG or optical tracking metrics.
- See [ARCHITECTURE.md](./ARCHITECTURE.md), [MODEL_CARD.md](./MODEL_CARD.md), and [DATA_SOURCES.md](./DATA_SOURCES.md) for full details.
