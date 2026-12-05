# Contributing Guidelines

Thank you for contributing to **PITCH//IQ / EPL Tactical Intelligence**. Please follow these engineering and analytical standards before opening a pull request:

---

## 1. Analytical Integrity Rules
- **Never fabricate metrics**: Do not synthesize xG, optical player tracking coordinates, or per-90 defensive stats when the live provider omits them. Return `null` and surface an explicit unavailability or fallback notice.
- **Probability Conservation**: Every prediction function must return `1X2` probabilities whose rounded values sum strictly to `1.0000`, and `Over 2.5 + Under 2.5` summing to `1.0000`.
- **Causal Backtesting**: Never include matchweeks $\ge t$ when fitting parameters used to score matchweek $t$.

---

## 2. Security & Environment Hygiene
- Keep `GEMINI_API_KEY`, `FOOTBALL_DATA_API_KEY`, and `ADMIN_API_TOKEN` strictly on the server (`server.ts` / `backend/`). Never read secret keys on the client or accept them in browser UI inputs.
- Validate all incoming API payloads with Zod (`src/schemas/domain.ts`) on Express routes and Python domain checks inside `backend/repository.py`.

---

## 3. Visual & Accessibility Standards
- Keep UI surfaces on Midnight Stadium tokens (`#080D16`, `#0F1A2B`, `#15243A`, `#253650`, `#C6FF38`, `#00D9FF`). Scope club hex colors strictly to club badges, fixtures, charts, and 3D kits.
- Apply `tabular-nums` to all numeric tables, clocks, probabilities, and scores.
- Provide static/2D alternatives for WebGL scenes and respect `prefers-reduced-motion`.

---

## 4. Required Verification Checks

Run all checks locally before submitting changes:

```bash
npm run lint
npm test
npm run build
```
