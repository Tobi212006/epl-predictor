/**
 * Portable TypeScript Poisson + Dixon-Coles + Elo Mathematical Engine
 * Strictly normalizes outcome probabilities to sum to 1.0000 and aligns
 * with the Python engine formulas in backend/model_engine.py.
 */

export interface ClubRatingInput {
  attackLog: number;
  defenseLog: number;
  recentFormLog?: number;
  eloRating?: number;
}

export interface PoissonMatchOutput {
  homeXg: number;
  awayXg: number;
  probHome: number;
  probDraw: number;
  probAway: number;
  over25Prob: number;
  under25Prob: number;
  bttsProb: number;
  topScorelines: Array<{ home: number; away: number; probability: number }>;
  scoreGrid: number[][];
}

const FACTORIALS = [1, 1, 2, 6, 24, 120, 720, 5040, 40320];
const MAX_GOALS = 8;

export function poissonPmf(k: number, lambda: number): number {
  const safeLam = Math.max(0.05, Math.min(6.5, lambda));
  const fact = FACTORIALS[k] ?? FACTORIALS[FACTORIALS.length - 1];
  return (Math.exp(-safeLam) * Math.pow(safeLam, k)) / fact;
}

export function dixonColesTau(i: number, j: number, lamH: number, lamA: number, rho: number): number {
  if (i === 0 && j === 0) return Math.max(0.05, 1.0 - lamH * lamA * rho);
  if (i === 0 && j === 1) return Math.max(0.05, 1.0 + lamH * rho);
  if (i === 1 && j === 0) return Math.max(0.05, 1.0 + lamA * rho);
  if (i === 1 && j === 1) return Math.max(0.05, 1.0 - rho);
  return 1.0;
}

export function computeEloExpected(homeElo: number, awayElo: number, homeAdvElo = 58): number {
  return 1 / (1 + Math.pow(10, (awayElo - (homeElo + homeAdvElo)) / 400));
}

export function normalize1X2Probabilities(pH: number, pD: number, pA: number): [number, number, number] {
  const total = pH + pD + pA || 1;
  const raw = [pH / total, pD / total, pA / total];
  const rounded = raw.map((v) => Math.round(v * 10000) / 10000);
  const diffUnits = Math.round(10000 - rounded.reduce((s, v) => s + Math.round(v * 10000), 0));
  if (diffUnits !== 0) {
    let maxIdx = 0;
    if (raw[1] > raw[maxIdx]) maxIdx = 1;
    if (raw[2] > raw[maxIdx]) maxIdx = 2;
    rounded[maxIdx] = Math.round((rounded[maxIdx] + diffUnits / 10000) * 10000) / 10000;
  }
  return [rounded[0], rounded[1], rounded[2]];
}

export function computeMatchProbabilities(
  home: ClubRatingInput,
  away: ClubRatingInput,
  opts?: {
    leagueAvg?: number;
    homeAdvLog?: number;
    rho?: number;
    eloWeight?: number;
    homeAdvantageBoost?: number;
  },
): PoissonMatchOutput {
  const leagueAvg = opts?.leagueAvg ?? 1.42;
  const homeAdvLog = Math.max(0.0, Math.min(0.55, (opts?.homeAdvLog ?? 0.24) + (opts?.homeAdvantageBoost ?? 0)));
  const rho = opts?.rho ?? -0.075;
  const eloWeight = opts?.eloWeight ?? 0.14;

  const halfHa = homeAdvLog / 2;
  const formDelta = (home.recentFormLog ?? 0) - (away.recentFormLog ?? 0);
  const eloDiff = (home.eloRating ?? 1500) - (away.eloRating ?? 1500);
  const eloSwing = eloWeight * Math.max(-0.45, Math.min(0.45, eloDiff / 400));

  const homeLogRate =
    Math.log(leagueAvg) + home.attackLog + away.defenseLog + halfHa + 0.5 * formDelta + 0.5 * eloSwing;
  const awayLogRate =
    Math.log(leagueAvg) + away.attackLog + home.defenseLog - halfHa - 0.5 * formDelta - 0.5 * eloSwing;

  const lamH = Math.max(0.28, Math.min(4.2, Math.exp(homeLogRate)));
  const lamA = Math.max(0.24, Math.min(3.8, Math.exp(awayLogRate)));

  const grid: number[][] = [];
  let gridSum = 0;
  for (let i = 0; i <= MAX_GOALS; i += 1) {
    const row: number[] = [];
    const pI = poissonPmf(i, lamH);
    for (let j = 0; j <= MAX_GOALS; j += 1) {
      const pJ = poissonPmf(j, lamA);
      const tau = dixonColesTau(i, j, lamH, lamA, rho);
      const pIJ = Math.max(0, pI * pJ * tau);
      row.push(pIJ);
      gridSum += pIJ;
    }
    grid.push(row);
  }

  let pHome = 0;
  let pDraw = 0;
  let pAway = 0;
  let over25 = 0;
  let btts = 0;
  const scorelines: Array<{ home: number; away: number; probability: number }> = [];

  for (let i = 0; i <= MAX_GOALS; i += 1) {
    for (let j = 0; j <= MAX_GOALS; j += 1) {
      const p = gridSum > 0 ? grid[i][j] / gridSum : 0;
      grid[i][j] = p;
      if (i > j) pHome += p;
      else if (i === j) pDraw += p;
      else pAway += p;
      if (i + j >= 3) over25 += p;
      if (i >= 1 && j >= 1) btts += p;
      scorelines.push({ home: i, away: j, probability: Math.round(p * 100000) / 100000 });
    }
  }

  const [probHome, probDraw, probAway] = normalize1X2Probabilities(pHome, pDraw, pAway);
  scorelines.sort((a, b) => b.probability - a.probability);
  const rOver = Math.round(Math.max(0, Math.min(1, over25)) * 10000) / 10000;

  return {
    homeXg: Math.round(lamH * 100) / 100,
    awayXg: Math.round(lamA * 100) / 100,
    probHome,
    probDraw,
    probAway,
    over25Prob: rOver,
    under25Prob: Math.round((1 - rOver) * 10000) / 10000,
    bttsProb: Math.round(Math.max(0, Math.min(1, btts)) * 10000) / 10000,
    topScorelines: scorelines.slice(0, 6),
    scoreGrid: grid.slice(0, 6).map((row) => row.slice(0, 6).map((v) => Math.round(v * 100000) / 100000)),
  };
}
