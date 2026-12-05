import React, { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
import { api } from '../lib/api';
import { DataFreshnessStrip, EmptyState, LoadingSkeleton } from '../components/common/DataFreshnessStrip';
import { ClubTlaBadge } from '../components/common/FootballMotifs';

export const HistoricalAnalysisPage: React.FC = () => {
  const contextQuery = useQuery({
    queryKey: ['season-context'],
    queryFn: api.getSeasonContext,
  });

  const finishedMatches = useMemo(() => {
    const all = contextQuery.data?.fixtures || [];
    return all.filter(
      (f) => f.status === 'FINISHED' && f.home_goals !== null && f.away_goals !== null,
    );
  }, [contextQuery.data?.fixtures]);

  const mwTrends = useMemo(() => {
    const byMw = new Map<number, { count: number; totalGoals: number; homeGoals: number; awayGoals: number }>();
    finishedMatches.forEach((m) => {
      const cur = byMw.get(m.matchweek) || { count: 0, totalGoals: 0, homeGoals: 0, awayGoals: 0 };
      const hg = m.home_goals || 0;
      const ag = m.away_goals || 0;
      cur.count += 1;
      cur.totalGoals += hg + ag;
      cur.homeGoals += hg;
      cur.awayGoals += ag;
      byMw.set(m.matchweek, cur);
    });
    return Array.from(byMw.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([mw, stats]) => ({
        mw: `MW ${mw}`,
        avgGoals: Number((stats.totalGoals / stats.count).toFixed(2)),
        homeAvg: Number((stats.homeGoals / stats.count).toFixed(2)),
        awayAvg: Number((stats.awayGoals / stats.count).toFixed(2)),
        matches: stats.count,
      }));
  }, [finishedMatches]);

  const outcomeSplits = useMemo(() => {
    let homeWins = 0;
    let draws = 0;
    let awayWins = 0;
    let totalHomeGoals = 0;
    let totalAwayGoals = 0;
    finishedMatches.forEach((m) => {
      const hg = m.home_goals || 0;
      const ag = m.away_goals || 0;
      totalHomeGoals += hg;
      totalAwayGoals += ag;
      if (hg > ag) homeWins += 1;
      else if (hg === ag) draws += 1;
      else awayWins += 1;
    });
    return {
      homeWins,
      draws,
      awayWins,
      totalHomeGoals,
      totalAwayGoals,
      chart: [
        { label: 'Home Wins', count: homeWins, goals: totalHomeGoals },
        { label: 'Draws', count: draws, goals: 0 },
        { label: 'Away Wins', count: awayWins, goals: totalAwayGoals },
      ],
    };
  }, [finishedMatches]);

  const teamStrengthScatter = useMemo(
    () =>
      (contextQuery.data?.teams || []).map((t) => ({
        name: t.short_name,
        tla: t.tla,
        attackLog: Number(t.attack_log.toFixed(3)),
        defenseLog: Number(t.defense_log.toFixed(3)),
        elo: t.elo_rating,
        points: t.points,
      })),
    [contextQuery.data?.teams],
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00D9FF]">
          PITCH//IQ Historical Match Ledger
        </div>
        <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#F4F7FA]">
          Historical Matchday &amp; Strength Trends
        </h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Computed strictly from completed 2026–27 matches in SQLite — zero synthetic back-filled history.
        </p>
      </div>

      <DataFreshnessStrip
        status={contextQuery.data?.status}
        isLoading={contextQuery.isLoading}
        error={contextQuery.error as Error | null}
      />

      {contextQuery.isLoading ? (
        <LoadingSkeleton rows={4} height="h-28" />
      ) : contextQuery.isError ? (
        <EmptyState
          title="Unable to Load Historical Data"
          description={(contextQuery.error as Error)?.message || 'Historical context unavailable.'}
          actionLabel="Retry"
          onAction={() => contextQuery.refetch()}
        />
      ) : finishedMatches.length === 0 ? (
        <EmptyState
          title="No Completed Matches Recorded Yet"
          description="Historical goal trends and venue outcome splits will populate automatically as soon as finished matches are synced."
        />
      ) : (
        <>
          {/* Summary KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">
            <div className="rounded-xl floodlit-card p-4">
              <div className="text-[11px] font-mono text-[#94A3B8] uppercase">Completed Matches</div>
              <div className="mt-1 font-display text-2xl font-bold text-[#F4F7FA]">
                {finishedMatches.length}
              </div>
              <div className="text-xs font-mono text-[#00D9FF] mt-0.5">Verified full-time results</div>
            </div>
            <div className="rounded-xl floodlit-card p-4">
              <div className="text-[11px] font-mono text-[#94A3B8] uppercase">Mean Goals / Match</div>
              <div className="mt-1 font-display text-2xl font-bold text-[#C6FF38]">
                {((outcomeSplits.totalHomeGoals + outcomeSplits.totalAwayGoals) / finishedMatches.length).toFixed(2)}
              </div>
              <div className="text-xs font-mono text-[#94A3B8] mt-0.5">
                {outcomeSplits.totalHomeGoals} H · {outcomeSplits.totalAwayGoals} A
              </div>
            </div>
            <div className="rounded-xl floodlit-card p-4">
              <div className="text-[11px] font-mono text-[#94A3B8] uppercase">Home Win Share</div>
              <div className="mt-1 font-display text-2xl font-bold text-[#00D9FF]">
                {((outcomeSplits.homeWins / finishedMatches.length) * 100).toFixed(1)}%
              </div>
              <div className="text-xs font-mono text-[#94A3B8] mt-0.5">
                {outcomeSplits.homeWins} Home Wins
              </div>
            </div>
            <div className="rounded-xl floodlit-card p-4">
              <div className="text-[11px] font-mono text-[#94A3B8] uppercase">Draw / Away Rate</div>
              <div className="mt-1 font-display text-2xl font-bold text-[#F4F7FA]">
                {((outcomeSplits.draws / finishedMatches.length) * 100).toFixed(1)}% / {((outcomeSplits.awayWins / finishedMatches.length) * 100).toFixed(1)}%
              </div>
              <div className="text-xs font-mono text-[#94A3B8] mt-0.5">
                {outcomeSplits.draws} Draws · {outcomeSplits.awayWins} Away
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Matchweek Goals Per Game Trend */}
            <div className="lg:col-span-7 rounded-xl floodlit-card p-5">
              <h2 className="font-display text-lg font-bold text-[#F4F7FA]">
                Matchweek Scoring Trend (Goals Per Game)
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Chronological scoring rate split by Home vs Away teams across finished matchweeks.
              </p>
              <div className="h-64 mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={mwTrends}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="mw" stroke="#94A3B8" fontSize={11} />
                    <YAxis stroke="#94A3B8" fontSize={11} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0F1A2B', borderColor: '#253650', fontSize: '12px', color: '#F4F7FA' }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Line type="monotone" dataKey="avgGoals" name="Total GPG" stroke="#C6FF38" strokeWidth={2.5} />
                    <Line type="monotone" dataKey="homeAvg" name="Home GPG" stroke="#00D9FF" strokeWidth={2} />
                    <Line type="monotone" dataKey="awayAvg" name="Away GPG" stroke="#EF4444" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Venue Outcome Split */}
            <div className="lg:col-span-5 rounded-xl floodlit-card p-5">
              <h2 className="font-display text-lg font-bold text-[#F4F7FA]">
                1X2 Venue Distribution
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                Observed result counts across completed 2026–27 Premier League fixtures.
              </p>
              <div className="h-64 mt-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={outcomeSplits.chart}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis dataKey="label" stroke="#94A3B8" fontSize={12} />
                    <YAxis stroke="#94A3B8" fontSize={12} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0F1A2B', borderColor: '#253650', fontSize: '12px', color: '#F4F7FA' }}
                    />
                    <Bar dataKey="count" name="Matches" fill="#00D9FF" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Attack vs Defense Log Strength Matrix */}
          <section className="rounded-xl floodlit-card p-5">
            <h2 className="font-display text-lg font-bold text-[#F4F7FA]">
              Attack vs Defense Strength Scatter (Recency-Weighted Log Rates)
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Higher Attack Log (+x) = stronger goal creation · Lower Defense Log (-y) = stronger goal prevention.
            </p>
            <div className="h-72 mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 10, right: 20, bottom: 10, left: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis type="number" dataKey="attackLog" name="Attack Log" stroke="#94A3B8" fontSize={11} />
                  <YAxis type="number" dataKey="defenseLog" name="Defense Log" stroke="#94A3B8" fontSize={11} />
                  <ZAxis type="number" dataKey="elo" range={[60, 260]} name="Elo" />
                  <Tooltip
                    cursor={{ strokeDasharray: '3 3' }}
                    contentStyle={{ backgroundColor: '#0F1A2B', borderColor: '#253650', fontSize: '12px', color: '#F4F7FA' }}
                    formatter={(value, name) => [String(value ?? ''), String(name ?? '')]}
                  />
                  <Scatter name="EPL Clubs" data={teamStrengthScatter} fill="#C6FF38" />
                </ScatterChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-xs text-left tabular-nums">
                <thead>
                  <tr className="border-b border-[#253650] text-[#94A3B8]">
                    <th className="py-2 pr-3">Club</th>
                    <th className="py-2 px-3 text-right">Elo</th>
                    <th className="py-2 px-3 text-right">Attack Log</th>
                    <th className="py-2 px-3 text-right">Defense Log</th>
                    <th className="py-2 pl-3 text-right">Points</th>
                  </tr>
                </thead>
                <tbody>
                  {(contextQuery.data?.teams || [])
                    .slice()
                    .sort((a, b) => b.elo_rating - a.elo_rating)
                    .map((t) => (
                      <tr key={t.team_id} className="border-b border-[#253650]/50">
                        <td className="py-2 pr-3">
                          <div className="flex items-center gap-2">
                            <ClubTlaBadge teamId={t.team_id} tla={t.tla} primaryColor={t.primary_color} secondaryColor={t.secondary_color} size="sm" />
                            <span className="font-semibold text-[#F4F7FA]">{t.short_name}</span>
                          </div>
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#C6FF38]">{t.elo_rating.toFixed(1)}</td>
                        <td className="py-2 px-3 text-right font-mono text-[#00D9FF]">{t.attack_log.toFixed(3)}</td>
                        <td className="py-2 px-3 text-right font-mono text-[#F4F7FA]">{t.defense_log.toFixed(3)}</td>
                        <td className="py-2 pl-3 text-right font-mono text-[#94A3B8]">{t.points}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
};
