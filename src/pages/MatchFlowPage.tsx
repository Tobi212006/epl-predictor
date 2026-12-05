import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { Camera, Dices, Pause, Play, RotateCcw } from 'lucide-react';
import { api } from '../lib/api';
import { useAppPreferences } from '../lib/quality';
import { useAppStore } from '../stores/useAppStore';
import { generateMatchSimulation } from '../engine/matchSimulator';
import { hashStringSeed } from '../engine/prng';
import type { TacticalPhase, TacticalSnapshot } from '../types/tactical';
import { DataFreshnessStrip, EmptyState, LoadingSkeleton } from '../components/common/DataFreshnessStrip';
import { resolveMatchupUiAccents } from '../components/common/FootballMotifs';
import { StadiumBattleBanner } from '../components/common/StadiumBattleBanner';
import { TacticalTheatreStage } from '../components/pitch/TacticalTheatreStage';
import {
  ARENA_CAMERAS,
  MatchArena2DFallback,
  MatchArena3D,
  type ArenaCameraPreset,
} from '../components/simulation/MatchArena3D';

type GameStateKey = 'level' | 'home_leads' | 'away_leads';

function offsetSnapshotX(snap: TacticalSnapshot, dx: number): TacticalSnapshot {
  return {
    ...snap,
    players: snap.players.map((p, idx) => ({
      ...p,
      x: idx === 0 ? p.x : Number(Math.max(8, Math.min(94, p.x + dx)).toFixed(1)),
    })),
  };
}

export const MatchFlowPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    selectedFixtureId,
    setSelectedFixtureId,
    use3D,
    isSoftwareGl,
    prefersReducedMotion,
    reportWebglFailed,
  } = useAppPreferences();
  const defaultSeed = useAppStore((s) => s.simulationSeed);

  const [arenaTab, setArenaTab] = useState<'arena3d' | 'flow'>('arena3d');

  // 3D Match Simulation Arena State
  const [simSeed, setSimSeed] = useState<number>(defaultSeed || 202627);
  const [tickIdx, setTickIdx] = useState<number>(0);
  const [simPlaying, setSimPlaying] = useState<boolean>(false);
  const [simSpeed, setSimSpeed] = useState<number>(1);
  const [cameraPreset, setCameraPreset] = useState<ArenaCameraPreset>('broadcast');
  const [cameraTick, setCameraTick] = useState<number>(0);

  // Conditional Scenario Flow State
  const [chapterIdx, setChapterIdx] = useState(0);
  const [gameState, setGameState] = useState<GameStateKey>('level');
  const [phase, setPhase] = useState<TacticalPhase>('in_possession');

  const statusQuery = useQuery({ queryKey: ['data-status'], queryFn: api.getDataStatus });
  const fixturesQuery = useQuery({
    queryKey: ['fixtures', 'match-flow-picker'],
    queryFn: async () => {
      const scheduled = await api.getFixtures({ status: 'SCHEDULED', limit: 30 });
      if (scheduled.items.length > 0) return scheduled;
      return api.getFixtures({ limit: 30 });
    },
  });

  const fixtureOptions = fixturesQuery.data?.items || [];
  const activeFixtureId = searchParams.get('fixture') || selectedFixtureId || fixtureOptions[0]?.id || '';

  const matchPredictionQuery = useQuery({
    queryKey: ['match-prediction', activeFixtureId],
    queryFn: () => api.getMatchPrediction(activeFixtureId),
    enabled: Boolean(activeFixtureId),
  });

  const flowQuery = useQuery({
    queryKey: ['match-flow', activeFixtureId],
    queryFn: () => api.getMatchFlow(activeFixtureId),
    enabled: Boolean(activeFixtureId) && arenaTab === 'flow',
  });

  const fixture = matchPredictionQuery.data?.fixture || flowQuery.data?.fixture;
  const prediction = matchPredictionQuery.data?.prediction || flowQuery.data?.prediction;

  const clashQuery = useQuery({
    queryKey: ['manager-clash', fixture?.home_team_id, fixture?.away_team_id],
    queryFn: () => api.getManagerClash(fixture!.home_team_id, fixture!.away_team_id),
    enabled: Boolean(fixture?.home_team_id && fixture?.away_team_id) && arenaTab === 'flow',
  });

  // Deterministic 90-min seeded timeline for 3D Match Arena
  const timeline = useMemo(() => {
    if (!fixture) return null;
    return generateMatchSimulation({
      fixtureId: fixture.id,
      homeShort: fixture.home_short,
      awayShort: fixture.away_short,
      homeXg: prediction?.home_xg ?? 1.45,
      awayXg: prediction?.away_xg ?? 1.15,
      homePlayers: matchPredictionQuery.data?.home_team.players || [],
      awayPlayers: matchPredictionQuery.data?.away_team.players || [],
      seed: simSeed,
    });
  }, [
    fixture,
    prediction?.home_xg,
    prediction?.away_xg,
    matchPredictionQuery.data?.home_team.players,
    matchPredictionQuery.data?.away_team.players,
    simSeed,
  ]);

  useEffect(() => {
    setTickIdx(0);
    setSimPlaying(false);
  }, [activeFixtureId, simSeed]);

  useEffect(() => {
    if (!simPlaying || !timeline) return;
    const intervalMs = Math.max(90, Math.round(450 / simSpeed));
    const id = setInterval(() => {
      setTickIdx((cur) => {
        if (cur >= timeline.frames.length - 1) {
          setSimPlaying(false);
          return cur;
        }
        return cur + 1;
      });
    }, intervalMs);
    return () => clearInterval(id);
  }, [simPlaying, simSpeed, timeline]);

  const currentFrame = timeline?.frames[tickIdx] || timeline?.frames[0];

  const activeChapter = flowQuery.data?.flow.chapters[chapterIdx];
  const activeState = activeChapter?.states[gameState];

  const shiftedHomeSnapshots = useMemo(() => {
    if (!clashQuery.data || !activeState) return null;
    const out: Record<TacticalPhase, TacticalSnapshot> = {} as Record<TacticalPhase, TacticalSnapshot>;
    (Object.keys(clashQuery.data.home.snapshots) as TacticalPhase[]).forEach((ph) => {
      out[ph] = offsetSnapshotX(clashQuery.data.home.snapshots[ph], activeState.home_line_offset_x);
    });
    return out;
  }, [clashQuery.data, activeState]);

  const shiftedAwaySnapshots = useMemo(() => {
    if (!clashQuery.data || !activeState) return null;
    const out: Record<TacticalPhase, TacticalSnapshot> = {} as Record<TacticalPhase, TacticalSnapshot>;
    (Object.keys(clashQuery.data.away.snapshots) as TacticalPhase[]).forEach((ph) => {
      out[ph] = offsetSnapshotX(clashQuery.data.away.snapshots[ph], activeState.away_line_offset_x);
    });
    return out;
  }, [clashQuery.data, activeState]);

  const homePrimary =
    matchPredictionQuery.data?.home_team.team.primary_color ||
    clashQuery.data?.home.team.primary_color ||
    '#00D9FF';
  const awayPrimary =
    matchPredictionQuery.data?.away_team.team.primary_color ||
    clashQuery.data?.away.team.primary_color ||
    '#EF4444';
  const { homeAccent: resolvedHomeColor, awayAccent: resolvedAwayColor } = fixture
    ? resolveMatchupUiAccents(
        {
          teamId: fixture.home_team_id,
          primaryColor: homePrimary,
          secondaryColor: matchPredictionQuery.data?.home_team.team.secondary_color,
        },
        {
          teamId: fixture.away_team_id,
          primaryColor: awayPrimary,
          secondaryColor: matchPredictionQuery.data?.away_team.team.secondary_color,
        },
      )
    : { homeAccent: '#00D9FF', awayAccent: '#EF4444' };

  const activeWebgl = use3D && !prefersReducedMotion;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00D9FF]">
            PITCH//IQ Match Simulation Arena
          </div>
          <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#F4F7FA]">
            3D Match Arena &amp; Scenario Flow
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Watch seeded 90-minute pitch simulations calibrated from Poisson xG or inspect conditional score-state shifts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0F1A2B] border border-[#253650]">
            <button
              type="button"
              onClick={() => setArenaTab('arena3d')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium min-h-[36px] ${
                arenaTab === 'arena3d'
                  ? 'bg-[#C6FF38] text-[#080D16] font-bold'
                  : 'text-[#94A3B8] hover:text-[#F4F7FA]'
              }`}
            >
              3D Match Arena
            </button>
            <button
              type="button"
              onClick={() => setArenaTab('flow')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium min-h-[36px] ${
                arenaTab === 'flow'
                  ? 'bg-[#C6FF38] text-[#080D16] font-bold'
                  : 'text-[#94A3B8] hover:text-[#F4F7FA]'
              }`}
            >
              Conditional Flow
            </button>
          </div>

          <select
            aria-label="Select fixture for match simulation"
            value={activeFixtureId}
            onChange={(e) => {
              const nextId = e.target.value;
              setSelectedFixtureId(nextId);
              setSearchParams({ fixture: nextId });
              setSimSeed(hashStringSeed(nextId));
            }}
            className="rounded-lg bg-[#0F1A2B] border border-[#253650] px-3 py-2 text-xs text-[#F4F7FA] min-h-[38px]"
          >
            {fixtureOptions.map((fx) => (
              <option key={fx.id} value={fx.id}>
                MW {fx.matchweek}: {fx.home_short} vs {fx.away_short}
              </option>
            ))}
          </select>
        </div>
      </div>

      <DataFreshnessStrip
        status={statusQuery.data}
        isLoading={statusQuery.isLoading}
        error={statusQuery.error as Error | null}
      />

      {arenaTab === 'arena3d' ? (
        matchPredictionQuery.isLoading ? (
          <LoadingSkeleton rows={4} height="h-28" />
        ) : matchPredictionQuery.isError || !fixture || !timeline || !currentFrame ? (
          <EmptyState
            title="Unable to Initialize 3D Match Simulation"
            description={(matchPredictionQuery.error as Error)?.message || 'Fixture parameters unavailable.'}
            actionLabel="Retry"
            onAction={() => matchPredictionQuery.refetch()}
          />
        ) : (
          <div className="flex flex-col gap-5">
            {/* Honest Seeded Simulation Notice */}
            <div className="rounded-xl bg-[#0F1A2B] border border-[#F59E0B]/40 px-4 py-3 text-xs text-[#F59E0B] flex flex-wrap items-center justify-between gap-3">
              <span>
                <strong>Conceptual Seeded Simulation:</strong> 22 articulated player trajectories &amp; events generated deterministically from Python xG ({prediction?.home_xg.toFixed(2)} – {prediction?.away_xg.toFixed(2)}) via seed <code className="text-[#F4F7FA]">{simSeed}</code> — not optical tracking data or guaranteed outcome.
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <label htmlFor="sim-seed-input" className="text-[11px] text-[#94A3B8] font-mono">Seed:</label>
                <input
                  id="sim-seed-input"
                  type="number"
                  value={simSeed}
                  onChange={(e) => setSimSeed(Math.max(1, Number(e.target.value) || 1))}
                  className="w-24 rounded bg-[#15243A] border border-[#253650] px-2 py-1 text-xs font-mono text-[#F4F7FA]"
                />
                <button
                  type="button"
                  onClick={() => setSimSeed(Math.floor(10000 + Math.random() * 899999))}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#15243A] border border-[#253650] text-xs text-[#C6FF38] hover:border-[#C6FF38]"
                >
                  <Dices className="w-3.5 h-3.5" />
                  New Seed
                </button>
              </div>
            </div>

            {/* Broadcast Scoreboard HUD Outside WebGL Canvas */}
            <div className="rounded-xl bg-[#15243A] border border-[#253650] px-4 py-3 flex flex-wrap items-center justify-between gap-4 tabular-nums">
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs font-bold" style={{ color: resolvedHomeColor }}>
                  {fixture.home_tla}
                </span>
                <span className="px-3 py-1 rounded-lg bg-[#080D16] border border-[#253650] font-mono text-lg font-extrabold text-[#F4F7FA]">
                  {currentFrame.homeGoals} – {currentFrame.awayGoals}
                </span>
                <span className="font-mono text-xs font-bold" style={{ color: resolvedAwayColor }}>
                  {fixture.away_tla}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-5 text-xs font-mono">
                <span className="text-[#C6FF38] font-bold">{currentFrame.minute}&apos;</span>
                <span className="text-[#94A3B8]">
                  Poss: <strong className="text-[#F4F7FA]">{currentFrame.possessionHomePct}%</strong> – {100 - currentFrame.possessionHomePct}%
                </span>
                <span className="text-[#94A3B8]">
                  Shots: <strong className="text-[#F4F7FA]">{currentFrame.homeShots}</strong> – {currentFrame.awayShots}
                </span>
                <span className="text-[#00D9FF]">
                  Sim xG: {currentFrame.homeXgAccum.toFixed(2)} – {currentFrame.awayXgAccum.toFixed(2)}
                </span>
              </div>
            </div>

            {/* 3D WebGL Match Arena / 2D Vector Fallback + Event Feed */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              <div className="xl:col-span-8 flex flex-col gap-3">
                <div className="w-full h-[360px] sm:h-[460px] rounded-xl border border-[#253650] bg-[#080D16] overflow-hidden">
                  {activeWebgl ? (
                    <MatchArena3D
                      frame={currentFrame}
                      homeColor={resolvedHomeColor}
                      awayColor={resolvedAwayColor}
                      cameraPreset={cameraPreset}
                      cameraTick={cameraTick}
                      isSoftwareGl={isSoftwareGl}
                      onWebglLost={reportWebglFailed}
                    />
                  ) : (
                    <MatchArena2DFallback
                      frame={currentFrame}
                      homeColor={resolvedHomeColor}
                      awayColor={resolvedAwayColor}
                    />
                  )}
                </div>

                {/* Playback & Camera Controls */}
                <div className="rounded-xl bg-[#15243A] border border-[#253650] p-3.5 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (tickIdx >= timeline.frames.length - 1) setTickIdx(0);
                          setSimPlaying((p) => !p);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#C6FF38] text-[#080D16] text-xs font-bold min-h-[36px]"
                      >
                        {simPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        {simPlaying ? 'Pause' : 'Play Sim'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSimPlaying(false);
                          setTickIdx(0);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0F1A2B] border border-[#253650] text-xs text-[#94A3B8] hover:text-[#F4F7FA] min-h-[36px]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset
                      </button>

                      {[0.5, 1, 2, 4].map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => setSimSpeed(sp)}
                          className={`px-2.5 py-1.5 rounded-lg font-mono text-xs min-h-[36px] border ${
                            simSpeed === sp
                              ? 'bg-[#00D9FF]/20 text-[#00D9FF] border-[#00D9FF]/50 font-bold'
                              : 'bg-[#0F1A2B] text-[#94A3B8] border-[#253650]'
                          }`}
                        >
                          {sp}×
                        </button>
                      ))}
                    </div>

                    {activeWebgl && (
                      <div className="flex flex-wrap items-center gap-1">
                        <Camera className="w-3.5 h-3.5 text-[#94A3B8] mr-1" />
                        {(Object.keys(ARENA_CAMERAS) as ArenaCameraPreset[]).map((camKey) => (
                          <button
                            key={camKey}
                            type="button"
                            onClick={() => {
                              setCameraPreset(camKey);
                              setCameraTick((t) => t + 1);
                            }}
                            className={`px-2.5 py-1 rounded-md text-[11px] min-h-[32px] border ${
                              cameraPreset === camKey
                                ? 'bg-[#C6FF38]/20 text-[#C6FF38] border-[#C6FF38]/50 font-semibold'
                                : 'bg-[#0F1A2B] text-[#94A3B8] border-[#253650]'
                            }`}
                          >
                            {ARENA_CAMERAS[camKey].label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <label htmlFor="arena-scrubber" className="sr-only">Simulation minute scrubber</label>
                    <input
                      id="arena-scrubber"
                      type="range"
                      min={0}
                      max={timeline.frames.length - 1}
                      step={1}
                      value={tickIdx}
                      onChange={(e) => {
                        setSimPlaying(false);
                        setTickIdx(Number(e.target.value));
                      }}
                      className="w-full accent-[#C6FF38]"
                    />
                  </div>
                </div>
              </div>

              {/* Chronological Event Feed */}
              <div className="xl:col-span-4 rounded-xl bg-[#15243A] border border-[#253650] p-4 flex flex-col gap-3 max-h-[560px]">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#F4F7FA]">
                    Simulated Event Commentary
                  </h2>
                  <span className="font-mono text-[11px] text-[#00D9FF]">
                    FT {timeline.finalScore.home}–{timeline.finalScore.away}
                  </span>
                </div>

                <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1">
                  {timeline.events
                    .filter((ev) => ev.tick <= tickIdx || !simPlaying)
                    .slice()
                    .reverse()
                    .map((ev, i) => {
                      const isGoal = ev.type === 'goal';
                      const isCurrent = ev.tick <= tickIdx && ev.tick >= Math.max(0, tickIdx - 4);
                      return (
                        <button
                          key={`${ev.tick}-${i}`}
                          type="button"
                          onClick={() => {
                            setSimPlaying(false);
                            setTickIdx(ev.tick);
                          }}
                          className={`text-left rounded-lg p-2.5 border text-xs transition-colors ${
                            isGoal
                              ? 'bg-[#C6FF38]/12 border-[#C6FF38]/50 text-[#F4F7FA]'
                              : isCurrent
                              ? 'bg-[#0F1A2B] border-[#00D9FF]/50 text-[#F4F7FA]'
                              : 'bg-[#0F1A2B]/80 border-[#253650] text-[#94A3B8] hover:text-[#F4F7FA]'
                          }`}
                        >
                          <div className="flex items-center justify-between font-mono text-[10px]">
                            <span className={isGoal ? 'text-[#C6FF38] font-bold' : 'text-[#00D9FF]'}>
                              {ev.minute}&apos; · {ev.type.toUpperCase()}
                            </span>
                            {ev.xgDelta !== undefined && (
                              <span className="text-[#94A3B8]">xG {ev.xgDelta.toFixed(2)}</span>
                            )}
                          </div>
                          <div className="mt-1 leading-snug">{ev.description}</div>
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          </div>
        )
      ) : flowQuery.isError ? (
        <EmptyState
          title="Unable to Load Match-Flow Simulation"
          description={(flowQuery.error as Error)?.message || 'Failed to retrieve conditional timeline states.'}
          actionLabel={searchParams.get('fixture') && fixtureOptions[0] ? 'Load Next Fixture' : 'Retry Simulation'}
          onAction={() => {
            if (searchParams.get('fixture') && fixtureOptions[0]) {
              setSelectedFixtureId(fixtureOptions[0].id);
              setSearchParams({ fixture: fixtureOptions[0].id });
            } else {
              flowQuery.refetch();
            }
          }}
        />
      ) : flowQuery.isLoading || !flowQuery.data || !activeChapter || !activeState ? (
        <LoadingSkeleton rows={4} height="h-24" />
      ) : (
        <>
          <div className="rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/35 px-4 py-3 text-xs text-[#F59E0B]">
            <strong>Scenario analysis — not observed future events.</strong> Timeline states model conditional tactical height and pressing shifts from manager profiles.
          </div>

          {fixture && (
            <StadiumBattleBanner
              home={{
                id: fixture.home_team_id,
                name: fixture.home_name,
                shortName: fixture.home_short,
                tla: fixture.home_tla,
                primaryColor: homePrimary,
                secondaryColor: clashQuery.data?.home.team.secondary_color,
                managerName: clashQuery.data?.home.appointment?.manager_name,
                formation: activeState.home_shape,
                xg: prediction?.home_xg,
              }}
              away={{
                id: fixture.away_team_id,
                name: fixture.away_name,
                shortName: fixture.away_short,
                tla: fixture.away_tla,
                primaryColor: awayPrimary,
                secondaryColor: clashQuery.data?.away.team.secondary_color,
                managerName: clashQuery.data?.away.appointment?.manager_name,
                formation: activeState.away_shape,
                xg: prediction?.away_xg,
              }}
              venue={fixture.venue}
              matchweek={fixture.matchweek}
              status={fixture.status}
              liveClock={fixture.live_clock}
              homeGoals={fixture.home_goals}
              awayGoals={fixture.away_goals}
              probHome={prediction?.prob_home}
              probDraw={prediction?.prob_draw}
              probAway={prediction?.prob_away}
              fixtureId={fixture.id}
              mode="flow"
            />
          )}

          <div className="rounded-xl floodlit-card p-5 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Match timeline window">
                {flowQuery.data.flow.chapters.map((ch, idx) => (
                  <button
                    key={ch.window}
                    type="button"
                    onClick={() => setChapterIdx(idx)}
                    className={`px-4 py-2 rounded-lg text-xs font-mono font-semibold whitespace-nowrap min-h-[40px] transition-colors ${
                      chapterIdx === idx
                        ? 'bg-[#C6FF38] text-[#080D16] font-bold'
                        : 'bg-[#0F1A2B] text-[#94A3B8] hover:text-[#F4F7FA] border border-[#253650]'
                    }`}
                  >
                    {ch.window}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0F1A2B] border border-[#253650]" role="group" aria-label="Score state">
                {(
                  [
                    ['level', 'Level'],
                    ['home_leads', `${fixture?.home_short || 'Home'} Leads`],
                    ['away_leads', `${fixture?.away_short || 'Away'} Leads`],
                  ] as Array<[GameStateKey, string]>
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setGameState(key)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap min-h-[36px] transition-colors ${
                      gameState === key ? 'bg-[#00D9FF] text-[#080D16] font-bold' : 'text-[#94A3B8] hover:text-[#F4F7FA]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 text-xs pt-2 border-t border-[#253650]">
              <div>
                <div className="text-[#94A3B8]">{activeChapter.window} · {activeChapter.title}</div>
                <p className="mt-1.5 text-sm text-[#F4F7FA] leading-relaxed">{activeState.summary}</p>
              </div>
              <div className="rounded-lg bg-[#0F1A2B] border border-[#253650] p-3">
                <div className="text-[#00D9FF] font-semibold">
                  Hypothetical Shapes &amp; Pressing Shift
                </div>
                <div className="mt-1 font-mono text-[#F4F7FA] tabular-nums">
                  {fixture?.home_short}: {activeState.home_shape} ({activeState.home_press_shift >= 0 ? '+' : ''}{activeState.home_press_shift} press idx)
                </div>
                <div className="mt-1 font-mono text-[#EF4444] tabular-nums">
                  {fixture?.away_short}: {activeState.away_shape} ({activeState.away_press_shift >= 0 ? '+' : ''}{activeState.away_press_shift} press idx)
                </div>
              </div>
              <div className="rounded-lg bg-[#0F1A2B] border border-[#253650] p-3">
                <div className="text-[#C6FF38] font-semibold">Key Tactical Hypothesis &amp; Subs</div>
                <p className="mt-1 text-[#94A3B8]">{activeState.key_hypothesis}</p>
                <p className="mt-1 text-[#94A3B8]">{activeState.substitutions_note}</p>
              </div>
            </div>
          </div>

          {shiftedHomeSnapshots && shiftedAwaySnapshots && (
            <TacticalTheatreStage
              snapshots={shiftedHomeSnapshots}
              awaySnapshots={shiftedAwaySnapshots}
              homeColor={resolvedHomeColor}
              awayColor={resolvedAwayColor}
              phase={phase}
              onPhaseChange={setPhase}
              heightClass="h-[440px] sm:h-[520px]"
            />
          )}
        </>
      )}
    </div>
  );
};
