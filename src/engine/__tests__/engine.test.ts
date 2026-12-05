import { describe, expect, it } from 'vitest';
import { generateMatchSimulation } from '../matchSimulator';
import { computeMatchProbabilities, normalize1X2Probabilities } from '../poisson';
import { createSeededRng } from '../prng';
import { runSeasonMonteCarlo } from '../seasonMonteCarlo';
import {
  AnalystChatRequestSchema,
  TacticalSetupExportSchema,
  TeamPairSchema,
} from '../../schemas/domain';
import type { SeasonContextData } from '../../types/tactical';

describe('Quantitative Poisson + Dixon-Coles TS Engine', () => {
  it('strictly normalizes 1X2 probabilities to sum to 1.0000', () => {
    const cases: Array<[number, number, number]> = [
      [0.33333, 0.33333, 0.33334],
      [0.51234, 0.24129, 0.24637],
      [0.71, 0.19, 0.10],
    ];
    for (const [h, d, a] of cases) {
      const [nh, nd, na] = normalize1X2Probabilities(h, d, a);
      expect(Math.round((nh + nd + na) * 10000) / 10000).toBe(1.0);
    }
  });

  it('produces symmetric neutral advantage when teams are equal and home advantage favors home club', () => {
    const equal = computeMatchProbabilities(
      { attackLog: 0.1, defenseLog: -0.05, eloRating: 1550 },
      { attackLog: 0.1, defenseLog: -0.05, eloRating: 1550 },
      { homeAdvLog: 0.24 },
    );
    expect(equal.probHome).toBeGreaterThan(equal.probAway);
    expect(Math.round((equal.probHome + equal.probDraw + equal.probAway) * 10000) / 10000).toBe(1.0);
    expect(Math.round((equal.over25Prob + equal.under25Prob) * 10000) / 10000).toBe(1.0);
    expect(equal.bttsProb).toBeGreaterThan(0);
    expect(equal.bttsProb).toBeLessThan(1);
  });
});

describe('Deterministic Seeded Match Simulator & PRNG', () => {
  it('generates identical Mulberry32 streams and match timelines for the same seed', () => {
    const r1 = createSeededRng(202627);
    const r2 = createSeededRng(202627);
    expect(Array.from({ length: 10 }, () => r1())).toEqual(Array.from({ length: 10 }, () => r2()));

    const opts = {
      fixtureId: 'epl-test-01',
      homeShort: 'Arsenal',
      awayShort: 'Liverpool',
      homeXg: 1.72,
      awayXg: 1.24,
      homePlayers: Array.from({ length: 11 }, (_, i) => ({
        id: `h-${i}`,
        short_name: `Home${i + 1}`,
        shirt_number: i + 1,
        position: i === 0 ? 'GK' : 'MID',
      })),
      awayPlayers: Array.from({ length: 11 }, (_, i) => ({
        id: `a-${i}`,
        short_name: `Away${i + 1}`,
        shirt_number: i + 1,
        position: i === 0 ? 'GK' : 'MID',
      })),
      seed: 987654,
    };

    const simA = generateMatchSimulation(opts);
    const simB = generateMatchSimulation(opts);
    expect(simA.finalScore).toEqual(simB.finalScore);
    expect(simA.events).toEqual(simB.events);
    expect(simA.frames.length).toBe(181);
    expect(simA.frames[0].minute).toBe(0);
    expect(simA.frames[180].minute).toBe(90);
  });
});

describe('Monte Carlo Remaining-Season Simulator', () => {
  const miniContext: SeasonContextData = {
    status: {
      season: { id: '2026-27', label: '2026-27 Premier League', start_date: '2026-08-15', end_date: '2027-05-23' },
      provider: 'test',
      status: 'demo',
      is_demo: true,
      xg_available: false,
      last_synced_at: '2026-10-01T00:00:00Z',
      error_message: null,
      fixtures_total: 4,
      fixtures_finished: 0,
      fixtures_live: 0,
      model_version: null,
      setup_hint: 'test',
    },
    league_avg: 1.4,
    home_adv_log: 0.24,
    rho: -0.075,
    elo_weight: 0.14,
    xg_available: false,
    teams: [
      {
        team_id: 'club-a',
        name: 'Club A',
        short_name: 'Club A',
        tla: 'CLA',
        primary_color: '#EF0107',
        secondary_color: '#FFFFFF',
        played: 10,
        won: 7,
        drawn: 2,
        lost: 1,
        gf: 22,
        ga: 8,
        gd: 14,
        points: 23,
        xg_for: null,
        xg_against: null,
        form: ['W', 'W', 'D', 'W', 'W'],
        position: 1,
        elo_rating: 1620,
        attack_log: 0.28,
        defense_log: -0.22,
        recent_form_log: 0.04,
      },
      {
        team_id: 'club-b',
        name: 'Club B',
        short_name: 'Club B',
        tla: 'CLB',
        primary_color: '#6CABDD',
        secondary_color: '#1C2C5B',
        played: 10,
        won: 4,
        drawn: 2,
        lost: 4,
        gf: 14,
        ga: 14,
        gd: 0,
        points: 14,
        xg_for: null,
        xg_against: null,
        form: ['W', 'L', 'D', 'L', 'W'],
        position: 2,
        elo_rating: 1500,
        attack_log: 0.0,
        defense_log: 0.0,
        recent_form_log: 0.0,
      },
      {
        team_id: 'club-c',
        name: 'Club C',
        short_name: 'Club C',
        tla: 'CLC',
        primary_color: '#1B458F',
        secondary_color: '#C4122E',
        played: 10,
        won: 2,
        drawn: 2,
        lost: 6,
        gf: 8,
        ga: 20,
        gd: -12,
        points: 8,
        xg_for: null,
        xg_against: null,
        form: ['L', 'L', 'D', 'L', 'W'],
        position: 3,
        elo_rating: 1390,
        attack_log: -0.25,
        defense_log: 0.22,
        recent_form_log: -0.04,
      },
    ],
    fixtures: [
      {
        id: 'f1',
        matchweek: 11,
        kickoff_utc: '2026-11-01T15:00:00Z',
        status: 'SCHEDULED',
        home_team_id: 'club-a',
        away_team_id: 'club-c',
        home_goals: null,
        away_goals: null,
        home_short: 'Club A',
        home_tla: 'CLA',
        home_color: '#EF0107',
        away_short: 'Club C',
        away_tla: 'CLC',
        away_color: '#1B458F',
        home_xg: null,
        away_xg: null,
        prob_home: null,
        prob_draw: null,
        prob_away: null,
      },
      {
        id: 'f2',
        matchweek: 11,
        kickoff_utc: '2026-11-01T15:00:00Z',
        status: 'SCHEDULED',
        home_team_id: 'club-b',
        away_team_id: 'club-a',
        home_goals: null,
        away_goals: null,
        home_short: 'Club B',
        home_tla: 'CLB',
        home_color: '#6CABDD',
        away_short: 'Club A',
        away_tla: 'CLA',
        away_color: '#EF0107',
        home_xg: null,
        away_xg: null,
        prob_home: null,
        prob_draw: null,
        prob_away: null,
      },
    ],
  };

  it('produces reproducible projections and 100% finish probability rows', () => {
    const run1 = runSeasonMonteCarlo(miniContext, { simulations: 250, seed: 4242 });
    const run2 = runSeasonMonteCarlo(miniContext, { simulations: 250, seed: 4242 });
    expect(run1.standingsProjection).toEqual(run2.standingsProjection);
    expect(run1.standingsProjection[0].team_id).toBe('club-a');
    for (const row of run1.standingsProjection) {
      const sumPct = row.position_probs.reduce((a, b) => a + b, 0);
      expect(sumPct).toBeGreaterThan(99.0);
      expect(sumPct).toBeLessThan(101.0);
    }
  });
});

describe('Zod Domain Schemas', () => {
  it('validates custom pair, tactical export, and analyst payloads cleanly', () => {
    expect(TeamPairSchema.safeParse({ home_team_id: 'arsenal', away_team_id: 'liverpool' }).success).toBe(true);
    expect(TeamPairSchema.safeParse({ home_team_id: 'arsenal', away_team_id: 'arsenal' }).success).toBe(false);
    expect(AnalystChatRequestSchema.safeParse({ question: 'Summarize the top 4 race' }).success).toBe(true);
    expect(AnalystChatRequestSchema.safeParse({ question: 'a' }).success).toBe(false);

    const validSetup = {
      version: 1,
      teamId: 'arsenal',
      formation: '4-3-3',
      phase: 'base',
      sliders: {
        lineHeight: 65,
        pressingIntensity: 78,
        width: 72,
        passingDirectness: 48,
        tempo: 70,
        buildupStyle: 35,
        transitionSpeed: 74,
        attackingWidth: 76,
        defensiveCompactness: 68,
      },
      players: Array.from({ length: 11 }, (_, i) => ({
        id: `p-${i}`,
        short_name: `P${i}`,
        shirt_number: i + 1,
        role: 'CM',
        x: 50,
        y: 50,
      })),
      annotations: [],
    };
    expect(TacticalSetupExportSchema.safeParse(validSetup).success).toBe(true);
  });
});
