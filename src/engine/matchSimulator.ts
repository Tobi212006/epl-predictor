/**
 * Deterministic Seeded Match Simulation Engine
 * --------------------------------------------
 * Generates conceptual 90-minute pitch coordinates (22 players + 3D ball trajectory)
 * and discrete match events (Kickoff, Pass, Carry, Tackle, Shot, Save, Goal)
 * calibrated from a fixture's expected goals using a seeded Mulberry32 PRNG.
 *
 * NOTE: Conceptual tactical simulation for visualization only — never optical tracking data.
 */

import { createSeededRng, hashStringSeed } from './prng';

export type SimEventType =
  | 'kickoff'
  | 'pass'
  | 'carry'
  | 'tackle'
  | 'shot'
  | 'save'
  | 'goal'
  | 'fulltime';

export interface SimEvent {
  minute: number;
  tick: number;
  team: 'home' | 'away';
  type: SimEventType;
  actorName: string;
  targetName?: string;
  description: string;
  xgDelta?: number;
}

export interface SimPlayerFrame {
  id: string;
  shortName: string;
  shirtNumber: number;
  role: string;
  side: 'home' | 'away';
  x: number; // canonical [0, 100] left=home goal, right=away goal
  y: number; // canonical [0, 100]
}

export interface SimFrame {
  tick: number;
  minute: number;
  homeGoals: number;
  awayGoals: number;
  possessionHomePct: number;
  homeShots: number;
  awayShots: number;
  homeXgAccum: number;
  awayXgAccum: number;
  possessionSide: 'home' | 'away';
  ball: { x: number; y: number; z: number };
  players: SimPlayerFrame[];
  activeEvent?: SimEvent;
}

export interface MatchSimulationTimeline {
  seed: number;
  frames: SimFrame[];
  events: SimEvent[];
  finalScore: { home: number; away: number };
}

interface RosterInput {
  id: string;
  short_name: string;
  shirt_number: number;
  position: string;
}

const HOME_SLOTS: Array<[number, number, string]> = [
  [6, 50, 'GK'],
  [21, 18, 'LB'],
  [18, 38, 'LCB'],
  [18, 62, 'RCB'],
  [21, 82, 'RB'],
  [36, 50, 'DM'],
  [44, 31, 'LCM'],
  [44, 69, 'RCM'],
  [60, 19, 'LW'],
  [64, 50, 'ST'],
  [60, 81, 'RW'],
];

const AWAY_SLOTS: Array<[number, number, string]> = [
  [94, 50, 'GK'],
  [79, 82, 'LB'],
  [82, 62, 'LCB'],
  [82, 38, 'RCB'],
  [79, 18, 'RB'],
  [64, 50, 'DM'],
  [56, 69, 'LCM'],
  [56, 31, 'RCM'],
  [40, 81, 'LW'],
  [36, 50, 'ST'],
  [40, 19, 'RW'],
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export function generateMatchSimulation(opts: {
  fixtureId: string;
  homeShort: string;
  awayShort: string;
  homeXg: number;
  awayXg: number;
  homePlayers: RosterInput[];
  awayPlayers: RosterInput[];
  seed?: number;
}): MatchSimulationTimeline {
  const seed = opts.seed ?? hashStringSeed(opts.fixtureId);
  const rng = createSeededRng(seed);

  const totalTicks = 180; // 0..90 mins at 0.5-min resolution
  const hShare = clamp(opts.homeXg / Math.max(0.2, opts.homeXg + opts.awayXg), 0.32, 0.68);
  const hXgPerMin = opts.homeXg / 90;
  const aXgPerMin = opts.awayXg / 90;

  const pickRoster = (list: RosterInput[], slots: Array<[number, number, string]>, side: 'home' | 'away') =>
    slots.map((slot, idx) => {
      const p = list[idx];
      return {
        id: p?.id || `${side}-${idx + 1}`,
        shortName: p?.short_name || `${side === 'home' ? opts.homeShort : opts.awayShort} ${idx + 1}`,
        shirtNumber: p?.shirt_number || idx + 1,
        role: slot[2],
        baseX: slot[0],
        baseY: slot[1],
        side,
      };
    });

  const hRoster = pickRoster(opts.homePlayers, HOME_SLOTS, 'home');
  const aRoster = pickRoster(opts.awayPlayers, AWAY_SLOTS, 'away');

  let homeGoals = 0;
  let awayGoals = 0;
  let homeShots = 0;
  let awayShots = 0;
  let homeXgAccum = 0;
  let awayXgAccum = 0;
  let possessionTicksHome = 1;
  let possessionSide: 'home' | 'away' = 'home';
  let ballX = 50;
  let ballY = 50;
  let ballZ = 0;

  const events: SimEvent[] = [];
  const frames: SimFrame[] = [];

  for (let tick = 0; tick <= totalTicks; tick += 1) {
    const minute = Math.round(tick * 0.5);
    let activeEvent: SimEvent | undefined;

    if (tick === 0) {
      activeEvent = {
        minute: 0,
        tick,
        team: 'home',
        type: 'kickoff',
        actorName: hRoster[9].shortName,
        description: `${opts.homeShort} get the simulated match underway.`,
      };
      events.push(activeEvent);
    } else if (tick === totalTicks) {
      activeEvent = {
        minute: 90,
        tick,
        team: homeGoals >= awayGoals ? 'home' : 'away',
        type: 'fulltime',
        actorName: 'Referee',
        description: `Full-time in conceptual sim: ${opts.homeShort} ${homeGoals}–${awayGoals} ${opts.awayShort}.`,
      };
      events.push(activeEvent);
    } else {
      // Markov possession flip + progression
      const switchRoll = rng();
      if (switchRoll < 0.19) {
        possessionSide = rng() < hShare ? 'home' : 'away';
      }

      if (possessionSide === 'home') possessionTicksHome += 1;

      const attSide: 'home' | 'away' = possessionSide;
      const attTeam = attSide === 'home' ? hRoster : aRoster;
      const defTeam = attSide === 'home' ? aRoster : hRoster;
      const attLabel = attSide === 'home' ? opts.homeShort : opts.awayShort;
      const defLabel = attSide === 'home' ? opts.awayShort : opts.homeShort;

      const dir = attSide === 'home' ? 1 : -1;
      ballX = clamp(ballX + dir * (4 + rng() * 14) + (rng() - 0.5) * 6, 8, 92);
      ballY = clamp(50 + (rng() - 0.5) * 66, 8, 92);
      ballZ = rng() > 0.72 ? clamp(rng() * 1.4, 0, 1.5) : 0;

      // Check shot attempt calibrated to match xG rate
      const shotProb = (attSide === 'home' ? hXgPerMin : aXgPerMin) * 4.4 * (0.5 / 1.0);
      const inZone = attSide === 'home' ? ballX > 66 : ballX < 34;

      if (inZone && rng() < shotProb) {
        const shooter = attTeam[Math.floor(7 + rng() * 4)];
        const xgShot = 0.06 + rng() * 0.28;
        if (attSide === 'home') {
          homeShots += 1;
          homeXgAccum += xgShot;
        } else {
          awayShots += 1;
          awayXgAccum += xgShot;
        }

        ballX = attSide === 'home' ? 95 : 5;
        ballY = clamp(44 + (rng() - 0.5) * 14, 38, 62);
        ballZ = 0.55 + rng() * 0.85;

        const goalRoll = rng();
        if (goalRoll < xgShot * 1.08) {
          if (attSide === 'home') homeGoals += 1;
          else awayGoals += 1;
          activeEvent = {
            minute,
            tick,
            team: attSide,
            type: 'goal',
            actorName: shooter.shortName,
            xgDelta: Math.round(xgShot * 100) / 100,
            description: `GOAL (${minute}'): ${shooter.shortName} finishes for ${attLabel}!`,
          };
          events.push(activeEvent);
        } else {
          const isSave = rng() < 0.62;
          activeEvent = {
            minute,
            tick,
            team: isSave ? (attSide === 'home' ? 'away' : 'home') : attSide,
            type: isSave ? 'save' : 'shot',
            actorName: isSave ? defTeam[0].shortName : shooter.shortName,
            xgDelta: Math.round(xgShot * 100) / 100,
            description: isSave
              ? `${minute}' Save by ${defTeam[0].shortName} (${defLabel}) from ${shooter.shortName}'s effort.`
              : `${minute}' Shot wide by ${shooter.shortName} (${attLabel}).`,
          };
          events.push(activeEvent);
          possessionSide = attSide === 'home' ? 'away' : 'home';
        }
      } else if (tick % 8 === 0) {
        const pA = attTeam[Math.floor(2 + rng() * 8)];
        const pB = attTeam[Math.floor(3 + rng() * 7)];
        const evType: SimEventType = rng() < 0.24 ? 'tackle' : rng() < 0.48 ? 'carry' : 'pass';
        if (evType === 'tackle') {
          const tackler = defTeam[Math.floor(1 + rng() * 6)];
          activeEvent = {
            minute,
            tick,
            team: attSide === 'home' ? 'away' : 'home',
            type: 'tackle',
            actorName: tackler.shortName,
            description: `${minute}' ${tackler.shortName} wins possession for ${defLabel}.`,
          };
        } else {
          activeEvent = {
            minute,
            tick,
            team: attSide,
            type: evType,
            actorName: pA.shortName,
            targetName: pB.shortName,
            description:
              evType === 'pass'
                ? `${minute}' ${pA.shortName} threads pass to ${pB.shortName} (${attLabel}).`
                : `${minute}' ${pA.shortName} drives forward in possession (${attLabel}).`,
          };
        }
        events.push(activeEvent);
      }
    }

    // Position 22 players dynamically around ball block center
    const shiftFromBall = (ballX - 50) * 0.34;
    const widthFromBall = (ballY - 50) * 0.22;

    const players: SimPlayerFrame[] = [
      ...hRoster.map((p, idx) => {
        const isGk = idx === 0;
        const attPush = possessionSide === 'home' ? 5 : -5;
        const x = isGk ? clamp(p.baseX + shiftFromBall * 0.12, 3, 14) : clamp(p.baseX + shiftFromBall + attPush + (rng() - 0.5) * 3.2, 10, 94);
        const y = isGk ? clamp(50 + widthFromBall * 0.3, 42, 58) : clamp(p.baseY + widthFromBall + (rng() - 0.5) * 3.5, 6, 94);
        return { id: p.id, shortName: p.shortName, shirtNumber: p.shirtNumber, role: p.role, side: 'home' as const, x, y };
      }),
      ...aRoster.map((p, idx) => {
        const isGk = idx === 0;
        const attPush = possessionSide === 'away' ? -5 : 5;
        const x = isGk ? clamp(p.baseX + shiftFromBall * 0.12, 86, 97) : clamp(p.baseX + shiftFromBall + attPush + (rng() - 0.5) * 3.2, 6, 90);
        const y = isGk ? clamp(50 + widthFromBall * 0.3, 42, 58) : clamp(p.baseY + widthFromBall + (rng() - 0.5) * 3.5, 6, 94);
        return { id: p.id, shortName: p.shortName, shirtNumber: p.shirtNumber, role: p.role, side: 'away' as const, x, y };
      }),
    ];

    frames.push({
      tick,
      minute,
      homeGoals,
      awayGoals,
      possessionHomePct: Math.round((possessionTicksHome / (tick + 1)) * 100),
      homeShots,
      awayShots,
      homeXgAccum: Math.round(homeXgAccum * 100) / 100,
      awayXgAccum: Math.round(awayXgAccum * 100) / 100,
      possessionSide,
      ball: { x: ballX, y: ballY, z: ballZ },
      players,
      activeEvent,
    });
  }

  return {
    seed,
    frames,
    events,
    finalScore: { home: homeGoals, away: awayGoals },
  };
}
