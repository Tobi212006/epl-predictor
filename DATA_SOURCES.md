# Data Sources & Provenance

This application enforces strict provenance transparency so users always know whether values come from a live public feed, a labeled demo snapshot, or a deterministic conceptual simulation.

---

## 1. Live Feeds (`backend/providers.py`)

### ESPN Public EPL Scoreboard & Roster API (`eng.1`)
- **Provider Identifier**: `espn-live`
- **What is fetched**:
  - 2026–27 Premier League standings, club identifiers, and 380 season fixtures (kickoff timestamps, venue, status `SCHEDULED`/`LIVE`/`FINISHED`/`POSTPONED`, match clock, live & final scores).
  - Real 2026–27 club squad rosters and appearance counts (populated cleanly without synthetic `#player` placeholders).
  - Team match boxscore totals (`shots`, `shots_on_target`, `corners`, `possession_pct`) when reported by ESPN summaries.
- **What is NOT included**:
  - Official expected goals (`xG` / `xGA`) -> triggers transparent `goals_based_fallback` mode and lowers prediction confidence.
  - Optical tracking / event-level pass coordinates (`x, y`) -> live passing graphs report `unavailable_in_live_feed` unless the user explicitly clicks **Load Sample Demo Passing Data**.

### football-data.org v4 Free Tier (`football-data`)
- **Activation**: Set `DATA_PROVIDER=football-data` and configure `FOOTBALL_DATA_API_KEY` on the server.
- **Constraints**: 10 requests/minute rate limit, delayed scoreboard, no match stats or xG on free tier. Requires visible attribution.

---

## 2. Provider Freshness Policy

- A full provider sync is considered stale after six hours.
- The service performs a full sync on startup when the latest sync is missing, failed, or older than six hours, then schedules another full sync every six hours while running.
- The lightweight scoreboard tick is a separate operation for live clocks and scores; it does not reset the full-sync freshness timestamp.
- If a full sync fails, the API reports the provider error and preserves the last available fixture data rather than claiming it is fresh.

## 3. Deterministic Simulations vs. Observed Data

- **3D Match Arena (`src/engine/matchSimulator.ts`)**: Uses `Mulberry32` seeded PRNG + fixture expected goals to animate plausible tactical sequences. Explicitly badged as **Conceptual Tactical Simulation** (never live match telemetry).
- **Season Monte Carlo (`src/engine/seasonMonteCarlo.ts`)**: Projects remaining unplayed fixtures using calibrated SQLite team parameters and reports simulation count (`N`) and seed.
- **Historical Analysis (`/historical`)**: Uses strictly `FINISHED` fixtures from the local SQLite database without interpolating unplayed matches.
- **AI Football Analyst (`/analyst`)**: Grounded via `get_analyst_context()` directly from SQLite tables (`teams`, `fixtures`, `predictions`, `tactical_profiles`). Never fabricates matches or statistics when unavailable.
