import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Dices, Play, RotateCcw } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api';
import { useAppStore } from '../stores/useAppStore';
import { runSeasonMonteCarlo, type MonteCarloResult } from '../engine/seasonMonteCarlo';
import { DataFreshnessStrip, EmptyState, LoadingSkeleton } from '../components/common/DataFreshnessStrip';
import { ClubTlaBadge } from '../components/common/FootballMotifs';

export const SeasonSimulatorPage: React.FC = () => {
  const defaultSeed = useAppStore((s) => s.simulationSeed);
  const [simulations, setSimulations] = useState<number>(1000);
  const [seed, setSeed] = useState<number>(defaultSeed || 202627);
  const [homeAdvBoost, setHomeAdvBoost] = useState<number>(0);

  const [result, setResult] = useState<MonteCarloResult | null>(null);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  const contextQuery = useQuery({
    queryKey: ['season-context'],
    queryFn: api.getSeasonContext,
  });

  const executeSimulation = () => {
    const ctx = contextQuery.data;
    if (!ctx) return;
    setIsRunning(true);

    try {
      const worker = new Worker(new URL('../workers/seasonSim.worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (e) => {
        if (e.data?.ok && e.data?.result) {
          setResult(e.data.result);
        } else {
          setResult(runSeasonMonteCarlo(ctx, { simulations, seed, homeAdvantageBoost: homeAdvBoost }));
        }
        setIsRunning(false);
        worker.terminate();
      };
      worker.onerror = () => {
        setResult(runSeasonMonteCarlo(ctx, { simulations, seed, homeAdvantageBoost: homeAdvBoost }));
        setIsRunning(false);
        worker.terminate();
      };
      worker.postMessage({ ctx, simulations, seed, homeAdvantageBoost: homeAdvBoost });
    } catch {
      setResult(runSeasonMonteCarlo(ctx, { simulations, seed, homeAdvantageBoost: homeAdvBoost }));
      setIsRunning(false);
    }
  };

  useEffect(() => {
    if (contextQuery.data && !result) {
      executeSimulation();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contextQuery.data]);

  const topProjected = result?.standingsProjection?.[0];
  const relegationRiskLeader = useMemo(() => {
    if (!result?.standingsProjection?.length) return null;
    return [...result.standingsProjection].sort((a, b) => b.relegation_pct - a.relegation_pct)[0];
  }, [result]);

  const chartData = useMemo(
    () =>
      (result?.standingsProjection || []).slice(0, 10).map((t) => ({
        club: t.tla,
        currentPts: t.current_points,
        projectedPts: t.avg_points,
      })),
    [result],
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00D9FF]">
          PITCH//IQ Monte Carlo Engine
        </div>
        <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#F4F7FA]">
          Season Monte Carlo Simulator
        </h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Deterministic seeded simulation across all remaining 2026–27 Premier League fixtures inside a background Web Worker.
        </p>
      </div>

      <DataFreshnessStrip
        status={contextQuery.data?.status}
        isLoading={contextQuery.isLoading}
        error={contextQuery.error as Error | null}
      />

      {/* Simulation Controls */}
      <section className="rounded-xl floodlit-card p-5 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className="block text-[11px] font-mono text-[#94A3B8] mb-1">Simulations</label>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0F1A2B] border border-[#253650]">
              {[500, 1000, 2500].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setSimulations(n)}
                  className={`px-3 py-1.5 rounded text-xs font-mono min-h-[34px] ${
                    simulations === n
                      ? 'bg-[#C6FF38] text-[#080D16] font-bold'
                      : 'text-[#94A3B8] hover:text-[#F4F7FA]'
                  }`}
                >
                  {n}×
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="mc-seed" className="block text-[11px] font-mono text-[#94A3B8] mb-1">
              Deterministic Seed
            </label>
            <div className="flex items-center gap-1.5">
              <input
                id="mc-seed"
                type="number"
                value={seed}
                onChange={(e) => setSeed(Math.max(1, Number(e.target.value) || 1))}
                className="w-28 rounded-lg bg-[#0F1A2B] border border-[#253650] px-3 py-2 text-xs font-mono text-[#F4F7FA] min-h-[38px]"
              />
              <button
                type="button"
                onClick={() => setSeed(Math.floor(10000 + Math.random() * 899999))}
                title="Randomize seed"
                className="p-2 rounded-lg bg-[#0F1A2B] border border-[#253650] text-[#00D9FF] hover:border-[#00D9FF] min-h-[38px]"
              >
                <Dices className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="w-52">
            <div className="flex justify-between text-[11px] font-mono text-[#94A3B8] mb-1">
              <span>Home Adv Shift</span>
              <span className="text-[#C6FF38]">{homeAdvBoost >= 0 ? '+' : ''}{homeAdvBoost.toFixed(2)}</span>
            </div>
            <input
              aria-label="Home Advantage Shift"
              type="range"
              min={-0.15}
              max={0.15}
              step={0.01}
              value={homeAdvBoost}
              onChange={(e) => setHomeAdvBoost(Number(e.target.value))}
              className="w-full accent-[#C6FF38]"
            />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSimulations(1000);
              setSeed(202627);
              setHomeAdvBoost(0);
            }}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#0F1A2B] border border-[#253650] text-xs text-[#94A3B8] hover:text-[#F4F7FA] min-h-[40px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          <button
            type="button"
            disabled={isRunning || contextQuery.isLoading || !contextQuery.data}
            onClick={executeSimulation}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-[#C6FF38] text-[#080D16] text-xs font-bold uppercase tracking-wider hover:opacity-90 disabled:opacity-50 min-h-[40px]"
          >
            <Play className="w-3.5 h-3.5" />
            {isRunning ? 'Simulating...' : 'Run Monte Carlo'}
          </button>
        </div>
      </section>

      {contextQuery.isLoading ? (
        <LoadingSkeleton rows={5} height="h-20" />
      ) : contextQuery.isError ? (
        <EmptyState
          title="Unable to Load Season Context"
          description={(contextQuery.error as Error)?.message || 'Season context endpoint failed.'}
          actionLabel="Retry"
          onAction={() => contextQuery.refetch()}
        />
      ) : result ? (
        <>
          {/* Summary KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            <div className="rounded-xl floodlit-card p-4">
              <div className="text-[11px] font-mono text-[#94A3B8] uppercase">Title Favorite</div>
              <div className="mt-1 font-display text-2xl font-bold text-[#C6FF38]">
                {topProjected?.short_name || '—'}
              </div>
              <div className="text-xs font-mono text-[#F4F7FA] mt-0.5">
                {topProjected ? `${topProjected.title_pct.toFixed(1)}% Title · ${topProjected.avg_points} Proj Pts` : ''}
              </div>
            </div>
            <div className="rounded-xl floodlit-card p-4">
              <div className="text-[11px] font-mono text-[#94A3B8] uppercase">Highest Relegation Risk</div>
              <div className="mt-1 font-display text-2xl font-bold text-[#EF4444]">
                {relegationRiskLeader?.short_name || '—'}
              </div>
              <div className="text-xs font-mono text-[#F4F7FA] mt-0.5">
                {relegationRiskLeader ? `${relegationRiskLeader.relegation_pct.toFixed(1)}% Drop · ${relegationRiskLeader.avg_points} Pts` : ''}
              </div>
            </div>
            <div className="rounded-xl floodlit-card p-4">
              <div className="text-[11px] font-mono text-[#94A3B8] uppercase">Remaining Fixtures</div>
              <div className="mt-1 font-display text-2xl font-bold text-[#00D9FF]">
                {result.remainingFixturesCount}
              </div>
              <div className="text-xs font-mono text-[#94A3B8] mt-0.5">
                Simulated {result.simulations}× per run
              </div>
            </div>
            <div className="rounded-xl floodlit-card p-4">
              <div className="text-[11px] font-mono text-[#94A3B8] uppercase">Execution &amp; Seed</div>
              <div className="mt-1 font-display text-2xl font-bold text-[#F4F7FA]">
                {result.durationMs} ms
              </div>
              <div className="text-xs font-mono text-[#94A3B8] mt-0.5">
                Mulberry32 Seed #{result.seed}
              </div>
            </div>
          </div>

          {/* Chart & Table */}
          <section className="rounded-xl floodlit-card p-5">
            <h2 className="font-display text-lg font-bold text-[#F4F7FA]">
              Projected Final Points vs Current Points (Top 10)
            </h2>
            <div className="h-64 mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="club" stroke="#94A3B8" fontSize={12} />
                  <YAxis stroke="#94A3B8" fontSize={12} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#0F1A2B', borderColor: '#253650', fontSize: '12px', color: '#F4F7FA' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="currentPts" name="Current Points" fill="#00D9FF" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="projectedPts" name="Projected Mean Pts" fill="#C6FF38" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* Full 20-Club Monte Carlo Projection Table */}
          <section className="rounded-xl floodlit-card p-5">
            <h2 className="font-display text-lg font-bold text-[#F4F7FA] mb-3">
              Full Projected Premier League Table ({result.simulations} Runs)
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs tabular-nums border-collapse">
                <thead>
                  <tr className="border-b border-[#253650] text-[#94A3B8]">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 px-2">Club</th>
                    <th className="py-2 px-2 text-right">Cur</th>
                    <th className="py-2 px-2 text-right">Proj Pts</th>
                    <th className="py-2 px-2 text-right hidden sm:table-cell">Min–Max</th>
                    <th className="py-2 px-2 text-right">Title %</th>
                    <th className="py-2 px-2 text-right">Top 4 %</th>
                    <th className="py-2 px-2 text-right hidden md:table-cell">Top 6 %</th>
                    <th className="py-2 pl-2 text-right">Rel %</th>
                  </tr>
                </thead>
                <tbody>
                  {result.standingsProjection.map((row, idx) => (
                    <tr key={row.team_id} className="border-b border-[#253650]/50 hover:bg-[#0F1A2B]/65">
                      <td className="py-2 pr-2 font-mono text-[#94A3B8]">{idx + 1}</td>
                      <td className="py-2 px-2">
                        <div className="flex items-center gap-2">
                          <ClubTlaBadge
                            teamId={row.team_id}
                            tla={row.tla}
                            primaryColor={row.primary_color}
                            secondaryColor={row.secondary_color}
                            size="sm"
                          />
                          <span className="font-semibold text-[#F4F7FA]">{row.short_name}</span>
                        </div>
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-[#94A3B8]">{row.current_points}</td>
                      <td className="py-2 px-2 text-right font-mono font-bold text-[#C6FF38]">
                        {row.avg_points.toFixed(1)}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-[#94A3B8] hidden sm:table-cell">
                        {row.min_points}–{row.max_points}
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-[#C6FF38]">
                        {row.title_pct.toFixed(1)}%
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-[#00D9FF]">
                        {row.top4_pct.toFixed(1)}%
                      </td>
                      <td className="py-2 px-2 text-right font-mono text-[#F4F7FA] hidden md:table-cell">
                        {row.top6_pct.toFixed(1)}%
                      </td>
                      <td className="py-2 pl-2 text-right font-mono text-[#EF4444]">
                        {row.relegation_pct.toFixed(1)}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Position Probability Heatmap Grid (Clubs x Ranks 1-20) */}
          <section className="rounded-xl floodlit-card p-5">
            <h2 className="font-display text-lg font-bold text-[#F4F7FA]">
              Position Finish Probability Matrix (1st – 20th %)
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5 mb-3">
              Percentage of simulated seasons each club finishes in exact league positions 1 through 20.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-[10px] font-mono tabular-nums border-collapse">
                <thead>
                  <tr className="border-b border-[#253650] text-[#94A3B8]">
                    <th className="py-1.5 pr-2 text-left">Club</th>
                    {Array.from({ length: result.standingsProjection.length }, (_, i) => i + 1).map((pos) => (
                      <th key={pos} className="py-1.5 px-1 text-center">{pos}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.standingsProjection.map((row) => (
                    <tr key={row.team_id} className="border-b border-[#253650]/40">
                      <td className="py-1 pr-2 font-bold text-[#F4F7FA] whitespace-nowrap">{row.tla}</td>
                      {row.position_probs.map((pct, pIdx) => {
                        const alpha = Math.min(0.75, pct / 42);
                        const bgColor =
                          pIdx < 4
                            ? `rgba(0, 217, 255, ${alpha.toFixed(2)})`
                            : pIdx >= row.position_probs.length - 3
                            ? `rgba(239, 68, 68, ${alpha.toFixed(2)})`
                            : `rgba(198, 255, 56, ${alpha.toFixed(2)})`;
                        return (
                          <td
                            key={pIdx}
                            className="p-1 text-center border border-[#080D16]/70 text-[#F4F7FA]"
                            style={{ backgroundColor: pct > 0 ? bgColor : 'transparent' }}
                            title={`${row.short_name} finishing #${pIdx + 1}: ${pct.toFixed(1)}%`}
                          >
                            {pct >= 1 ? Math.round(pct) : pct > 0 ? '·' : ''}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
};
