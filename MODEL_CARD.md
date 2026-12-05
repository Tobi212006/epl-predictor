# Quantitative Model Card

**Active Model Version**: `v1.3-elo-poisson-dc` (`poisson-dc-v1.3`)

---

## 1. Modeling Formulation

The prediction engine (`backend/model_engine.py` + `src/engine/poisson.ts`) combines three interpretable statistical components:

1. **Time-Decayed Opponent-Adjusted Poisson GLM (Iterative Proportional Fitting)**:
   - Each completed match receives exponential recency decay: $w_m = \exp(-\lambda \cdot \Delta\text{MW})$, with $\lambda = 0.035$ per matchweek.
   - Attack ($\alpha_i$) and defense ($\beta_j$) log-rates are estimated iteratively against league average goals ($\mu$) and fitted home advantage ($\gamma$), regularized toward zero with Bayesian sample-size shrinkage ($k = 6.0$).
   - When verified xG exists across $\ge 60\%$ of completed matches (and $\ge 10$ matches), effective scoring rates blend `0.55 * xG + 0.45 * goals`. Otherwise, the model switches cleanly to `goals_based_fallback` mode (`xg_weight = 0.0`).
2. **Sequential Club Elo Differential**:
   - Strictly causal chronological Elo updates (`K = 22.0`, home advantage `+58.0` Elo points, goal-margin multiplier) track slow regime shifts and feed a bounded log-rate adjustment ($\text{elo\_weight} = 0.14$) into expected goals $\lambda_H, \lambda_A$.
   - Recovery rest-day differentials (`±7` days cap, active when $|\Delta \text{days}| \ge 2$) apply a bounded `±0.0225` log-rate swing.
3. **Dixon–Coles Low-Score Correlation & Exact Normalization**:
   - Evaluates a $9 \times 9$ grid ($0\dots8$ goals per side) applying Dixon–Coles $\tau(i, j, \lambda_H, \lambda_A, \rho)$ on $(0,0), (0,1), (1,0), (1,1)$ scorelines ($\rho = -0.075$ when validated).
   - Outcome probabilities (`prob_home`, `prob_draw`, `prob_away`) and `Over/Under 2.5` are normalized on the grid and rounded cleanly so `prob_home + prob_draw + prob_away === 1.0000`.

---

## 2. Strictly Causal Evaluation

`run_chronological_backtest()` walks forward matchweek-by-matchweek after a 3-matchweek warmup window. For matchweek $t$, only matches with matchweek $< t$ are visible during training—preventing future-result leakage.

Every evaluation compares three nested specifications on identical out-of-sample fixtures:
- `pure_poisson` ($\rho = 0, w_{\text{elo}} = 0$)
- `dixon_coles` ($\rho = -0.075, w_{\text{elo}} = 0$)
- `elo_poisson_blend` ($\rho = -0.075, w_{\text{elo}} = 0.14$)

Metrics tracked: **Brier Score**, **Multi-Class Log Loss**, **Top-1 Hit Rate %**, and **5-Bin Reliability Calibration**.

---

## 3. Intended Use & Limitations

- **Intended Use**: Educational match analysis, scenario sensitivity testing, and season-trajectory exploration.
- **Explicit Non-Claims**: Not financial/betting advice. Does not observe live injuries inside a match (e.g., red cards), pitch weather, or referee tendencies. Tactical formations updated in `Tactical Lab` or `What-If Lab` without validated player-availability or venue swaps are explicitly tagged `tactical_only` and do **not** alter quantitative win probabilities.
