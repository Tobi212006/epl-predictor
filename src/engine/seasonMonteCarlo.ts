/**
 * Monte Carlo Remaining-Season Simulator
 * Runs N seeded stochastic simulations across remaining EPL fixtures using calibrated
 * Poisson + Elo expected goal rates from SQLite team parameters.
 */

import type { SeasonContextData } from '../types/tactical';
import { computeMatchProbabilities } from './poisson';
import { createSeededRng, samplePoisson } from './prng';

export interface MonteCarloTeamOutcome {
  team_id: string;
  short_name: string;
  tla: string;
  primary_color: string;
  secondary_color: string;
  current_points: number;
  current_played: number;
  elo_rating: number;
  avg_points: number;
  min_points: number;
  max_points: number;
  avg_gd: number;
  title_pct: number;
  top4_pct: number;
  top6_pct: number;
  relegation_pct: number;
  position_probs: number[]; // length 20, percentages 0..100 for pos 1..20
}

export interface MonteCarloResult {
  simulations: number;
  seed: number;
  remainingFixturesCount: number;
  durationMs: number;
  standingsProjection: MonteCarloTeamOutcome[];
}

export function runSeasonMonteCarlo(
  ctx: SeasonContextData,
  opts: {
    simulations: number;
    seed: number;
    homeAdvantageBoost?: number;
  },
): MonteCarloResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const nSims = Math.max(100, Math.min(5000, Math.floor(opts.simulations)));
  const rng = createSeededRng(opts.seed);

  const teams = ctx.teams;
  const nTeams = teams.length;
  const teamIndex = new Map<string, number>();
  teams.forEach((t, idx) => teamIndex.set(t.team_id, idx));

  const remaining = ctx.fixtures.filter((fx) => fx.status !== 'FINISHED' && fx.status !== 'POSTPONED');

  // Precompute lambdas for each remaining fixture once
  const matchLambdas = remaining
    .map((fx) => {
      const hIdx = teamIndex.get(fx.home_team_id);
      const aIdx = teamIndex.get(fx.away_team_id);
      if (hIdx === undefined || aIdx === undefined) return null;
      const h = teams[hIdx];
      const a = teams[aIdx];
      const dist = computeMatchProbabilities(
        {
          attackLog: h.attack_log,
          defenseLog: h.defense_log,
          recentFormLog: h.recent_form_log,
          eloRating: h.elo_rating,
        },
        {
          attackLog: a.attack_log,
          defenseLog: a.defense_log,
          recentFormLog: a.recent_form_log,
          eloRating: a.elo_rating,
        },
        {
          leagueAvg: ctx.league_avg,
          homeAdvLog: ctx.home_adv_log,
          rho: ctx.rho,
          eloWeight: ctx.elo_weight,
          homeAdvantageBoost: opts.homeAdvantageBoost ?? 0,
        },
      );
      return { hIdx, aIdx, lamH: dist.homeXg, lamA: dist.awayXg };
    })
    .filter((x): x is { hIdx: number; aIdx: number; lamH: number; lamA: number } => Boolean(x));

  const sumPts = new Float64Array(nTeams);
  const sumGd = new Float64Array(nTeams);
  const minPts = new Int32Array(nTeams).fill(999);
  const maxPts = new Int32Array(nTeams).fill(-1);
  const titleCount = new Int32Array(nTeams);
  const top4Count = new Int32Array(nTeams);
  const top6Count = new Int32Array(nTeams);
  const relCount = new Int32Array(nTeams);
  const posCounts = Array.from({ length: nTeams }, () => new Int32Array(nTeams));

  const basePts = teams.map((t) => t.points);
  const baseGf = teams.map((t) => t.gf);
  const baseGa = teams.map((t) => t.ga);
  const simPts = new Int32Array(nTeams);
  const simGf = new Int32Array(nTeams);
  const simGa = new Int32Array(nTeams);
  const order = Array.from({ length: nTeams }, (_, i) => i);

  for (let s = 0; s < nSims; s += 1) {
    for (let i = 0; i < nTeams; i += 1) {
      simPts[i] = basePts[i];
      simGf[i] = baseGf[i];
      simGa[i] = baseGa[i];
    }

    for (let m = 0; m < matchLambdas.length; m += 1) {
      const { hIdx, aIdx, lamH, lamA } = matchLambdas[m];
      const hg = samplePoisson(lamH, rng);
      const ag = samplePoisson(lamA, rng);
      simGf[hIdx] += hg;
      simGa[hIdx] += ag;
      simGf[aIdx] += ag;
      simGa[aIdx] += hg;
      if (hg > ag) {
        simPts[hIdx] += 3;
      } else if (hg === ag) {
        simPts[hIdx] += 1;
        simPts[aIdx] += 1;
      } else {
        simPts[aIdx] += 3;
      }
    }

    order.sort((a, b) => {
      if (simPts[b] !== simPts[a]) return simPts[b] - simPts[a];
      const gdB = simGf[b] - simGa[b];
      const gdA = simGf[a] - simGa[a];
      if (gdB !== gdA) return gdB - gdA;
      return simGf[b] - simGf[a];
    });

    for (let pos = 0; pos < nTeams; pos += 1) {
      const tidx = order[pos];
      const pts = simPts[tidx];
      const gd = simGf[tidx] - simGa[tidx];
      sumPts[tidx] += pts;
      sumGd[tidx] += gd;
      if (pts < minPts[tidx]) minPts[tidx] = pts;
      if (pts > maxPts[tidx]) maxPts[tidx] = pts;
      posCounts[tidx][pos] += 1;
      if (pos === 0) titleCount[tidx] += 1;
      if (pos < 4) top4Count[tidx] += 1;
      if (pos < 6) top6Count[tidx] += 1;
      if (pos >= nTeams - 3) relCount[tidx] += 1;
    }
  }

  const standingsProjection: MonteCarloTeamOutcome[] = teams
    .map((t, i) => ({
      team_id: t.team_id,
      short_name: t.short_name,
      tla: t.tla,
      primary_color: t.primary_color,
      secondary_color: t.secondary_color,
      current_points: t.points,
      current_played: t.played,
      elo_rating: t.elo_rating,
      avg_points: Math.round((sumPts[i] / nSims) * 10) / 10,
      min_points: minPts[i] === 999 ? t.points : minPts[i],
      max_points: maxPts[i] === -1 ? t.points : maxPts[i],
      avg_gd: Math.round((sumGd[i] / nSims) * 10) / 10,
      title_pct: Math.round((titleCount[i] / nSims) * 1000) / 10,
      top4_pct: Math.round((top4Count[i] / nSims) * 1000) / 10,
      top6_pct: Math.round((top6Count[i] / nSims) * 1000) / 10,
      relegation_pct: Math.round((relCount[i] / nSims) * 1000) / 10,
      position_probs: Array.from(posCounts[i]).map((cnt) => Math.round((cnt / nSims) * 1000) / 10),
    }))
    .sort((a, b) => b.avg_points - a.avg_points || b.avg_gd - a.avg_gd);

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return {
    simulations: nSims,
    seed: opts.seed,
    remainingFixturesCount: matchLambdas.length,
    durationMs: Math.round(t1 - t0),
    standingsProjection,
  };
}
