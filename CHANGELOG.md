# Changelog

## 2.0.0 — PITCH//IQ Midnight Stadium Upgrade

### Design & UX
- Migrated full workspace chrome to **Midnight Stadium** tokens (`#080D16` obsidian canvas, `#0F1A2B` inset, `#15243A` elevated surface, `#253650` hairlines, `#C6FF38` volt, `#00D9FF` cyan) with `Barlow Condensed`, `Manrope`, and `JetBrains Mono` typography.
- Scoped all 20 Premier League club primary/secondary colors cleanly to club badges, fixture matchups, charts, and 3D kits while keeping workspace UI consistent.
- Added global **Command Palette (`⌘K` / `Ctrl+K`)**, collapsible navigation sidebar, and persistent Zustand user preferences (`useAppStore.ts`).

### Quantitative & Simulation Engines
- Upgraded Python model (`backend/model_engine.py` `v1.3-elo-poisson-dc`) with exponential matchweek recency decay (`decay_rate=0.035`), sequential club Elo ratings (`compute_elo_ratings`), rest-day recovery turnaround adjustments, BTTS probabilities, and 3-way walk-forward backtest benchmarks (`Pure Poisson`, `Dixon-Coles`, `Elo + Dixon-Coles Hybrid`).
- Added client-side deterministic `Mulberry32` PRNG (`src/engine/prng.ts`), TypeScript Poisson/Dixon-Coles/Elo engine (`src/engine/poisson.ts`), 90-minute match simulator (`src/engine/matchSimulator.ts`), and Web Worker Monte Carlo remaining-season simulator (`src/engine/seasonMonteCarlo.ts`).

### Workspaces & Integrations
- Added procedural Three.js **Night Stadium Hero** (`StadiumHeroCanvas3D.tsx`) and **3D Match Arena** (`MatchArena3D.tsx`) with reduced-motion and 2D pitch fallbacks.
- Upgraded **Tactical Lab** with 9 tactical sliders, SVG sketching (`Pass Arrow`, `Run Vector`, `Press Zone`), formation presets, Zod-validated JSON import/export, and shareable `?setup=` URLs.
- Added 5 new workspaces: `/players`, `/season-simulator`, `/historical`, `/analyst` (server-side `@google/genai` `gemini-4-hydrogen` grounded in SQLite), and `/settings`.
- Added `/api/v1/season/context` and `/api/v1/analyst/chat` with Zod validation and per-IP rate limiting.
