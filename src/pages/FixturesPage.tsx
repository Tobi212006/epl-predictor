import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Calculator, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useAppPreferences } from '../lib/quality';
import { DataFreshnessStrip, EmptyState, LoadingSkeleton } from '../components/common/DataFreshnessStrip';
import {
  CLUB_IDENTITY_META,
  ClubKitBadge,
  ClubTlaBadge,
  resolveMatchupUiAccents,
} from '../components/common/FootballMotifs';
import { ProbabilityBar } from '../components/common/ProbabilityBar';
import { useToast } from '../components/common/ToastProvider';

export const FixturesPage: React.FC = () => {
  const { setSelectedFixtureId } = useAppPreferences();
  const { pushToast } = useToast();
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'LIVE' | 'SCHEDULED' | 'FINISHED'>('ALL');
  const [matchweekFilter, setMatchweekFilter] = useState<string>('');
  const [teamFilter, setTeamFilter] = useState<string>('');

  const [predHome, setPredHome] = useState('arsenal');
  const [predAway, setPredAway] = useState('man-city');

  const statusQuery = useQuery({ queryKey: ['data-status'], queryFn: api.getDataStatus });
  const standingsQuery = useQuery({ queryKey: ['standings'], queryFn: api.getStandings });
  const fixturesQuery = useQuery({
    queryKey: ['fixtures', statusFilter, matchweekFilter, teamFilter],
    queryFn: () =>
      api.getFixtures({
        status: statusFilter,
        matchweek: matchweekFilter ? Number(matchweekFilter) : undefined,
        team_id: teamFilter || undefined,
        limit: 150,
      }),
  });

  const pairMutation = useMutation({
    mutationFn: () => api.predictPair(predHome, predAway),
    onSuccess: (res) => {
      pushToast({
        variant: 'success',
        title: `${res.home_team.team.short_name} vs ${res.away_team.team.short_name}`,
        description: `Projected xG: ${res.prediction.home_xg.toFixed(2)} – ${res.prediction.away_xg.toFixed(2)}.`,
      });
    },
    onError: (err: Error) => {
      pushToast({
        variant: 'error',
        title: 'Prediction Failed',
        description: err.message,
      });
    },
  });

  const teams = standingsQuery.data?.standings || [];
  const items = fixturesQuery.data?.items || [];

  const pairAccents = pairMutation.data
    ? resolveMatchupUiAccents(
        {
          teamId: pairMutation.data.home_team.team.id,
          primaryColor: pairMutation.data.home_team.team.primary_color,
          secondaryColor: pairMutation.data.home_team.team.secondary_color,
        },
        {
          teamId: pairMutation.data.away_team.team.id,
          primaryColor: pairMutation.data.away_team.team.primary_color,
          secondaryColor: pairMutation.data.away_team.team.secondary_color,
        },
      )
    : null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00D9FF]">
          PITCH//IQ Statistical Prediction Engine
        </div>
        <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#F4F7FA]">
          Prediction Engine &amp; 2026–27 Matchweeks
        </h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Run custom two-club Poisson + Dixon-Coles + Elo forecasts or browse all 38 Premier League matchweeks.
        </p>
      </div>

      <DataFreshnessStrip
        status={statusQuery.data}
        isLoading={statusQuery.isLoading}
        error={statusQuery.error as Error | null}
      />

      {/* Interactive Custom Matchup Prediction Engine Panel */}
      <section className="rounded-xl floodlit-card p-5 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F4F7FA] flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#C6FF38]" />
              Head-to-Head Matchup Prediction Calculator
            </h2>
            <p className="text-xs text-[#94A3B8] mt-0.5">
              Computes calibrated home/draw/away probabilities (sum = 100.0%), O/U 2.5, BTTS %, and top exact scorelines via Python.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Prediction Home Club"
              value={predHome}
              onChange={(e) => setPredHome(e.target.value)}
              className="rounded-lg bg-[#0F1A2B] border border-[#253650] px-3 py-2 text-xs text-[#F4F7FA] min-h-[38px]"
            >
              {teams.map((t) => (
                <option key={t.team_id} value={t.team_id} disabled={t.team_id === predAway}>
                  {t.short_name} (H)
                </option>
              ))}
            </select>
            <span className="font-mono text-xs text-[#94A3B8]">vs</span>
            <select
              aria-label="Prediction Away Club"
              value={predAway}
              onChange={(e) => setPredAway(e.target.value)}
              className="rounded-lg bg-[#0F1A2B] border border-[#253650] px-3 py-2 text-xs text-[#F4F7FA] min-h-[38px]"
            >
              {teams.map((t) => (
                <option key={t.team_id} value={t.team_id} disabled={t.team_id === predHome}>
                  {t.short_name} (A)
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => pairMutation.mutate()}
              disabled={pairMutation.isPending || predHome === predAway}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6FF38] text-[#080D16] text-xs font-bold hover:opacity-90 disabled:opacity-45 min-h-[38px]"
            >
              <Play className="w-3.5 h-3.5" />
              {pairMutation.isPending ? 'Computing...' : 'Run Model'}
            </button>
          </div>
        </div>

        {pairMutation.data && pairAccents && (
          <ProbabilityBar
            homeName={pairMutation.data.home_team.team.short_name}
            awayName={pairMutation.data.away_team.team.short_name}
            homeColor={pairAccents.homeAccent}
            awayColor={pairAccents.awayAccent}
            prediction={pairMutation.data.prediction}
            lastUpdated={statusQuery.data?.last_synced_at}
          />
        )}
      </section>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl floodlit-card p-3.5">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0F1A2B] border border-[#253650] rounded-lg" role="group" aria-label="Fixture status filter">
          {(['ALL', 'LIVE', 'SCHEDULED', 'FINISHED'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 min-h-[38px] transition-colors ${
                statusFilter === st ? 'bg-[#C6FF38] text-[#080D16] font-bold' : 'text-[#94A3B8] hover:text-[#F4F7FA]'
              }`}
            >
              {st === 'ALL' ? 'All Matches' : st === 'LIVE' ? 'Live Now' : st === 'SCHEDULED' ? 'Upcoming' : 'Completed'}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
          <select
            aria-label="Filter by matchweek"
            value={matchweekFilter}
            onChange={(e) => setMatchweekFilter(e.target.value)}
            className="flex-1 sm:flex-initial rounded-lg bg-[#0F1A2B] border border-[#253650] px-3 py-1.5 text-xs text-[#F4F7FA] min-h-[38px]"
          >
            <option value="">All Matchweeks (1–38)</option>
            {Array.from({ length: 38 }, (_, i) => i + 1).map((mw) => (
              <option key={mw} value={mw}>
                Matchweek {mw}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by team"
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="flex-1 sm:flex-initial rounded-lg bg-[#0F1A2B] border border-[#253650] px-3 py-1.5 text-xs text-[#F4F7FA] min-h-[38px]"
          >
            <option value="">All 20 Clubs</option>
            {teams.map((t) => (
              <option key={t.team_id} value={t.team_id}>
                {t.short_name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Fixture Cards */}
      {fixturesQuery.isLoading ? (
        <LoadingSkeleton rows={6} height="h-24" />
      ) : fixturesQuery.isError ? (
        <EmptyState
          title="Unable to Load Fixtures"
          description={(fixturesQuery.error as Error)?.message || 'Failed to query fixtures API.'}
          actionLabel="Retry"
          onAction={() => fixturesQuery.refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No fixtures match your filter"
          description="Adjust matchweek, club, or status filters to view available fixtures."
          actionLabel="Clear Filters"
          onAction={() => {
            setStatusFilter('ALL');
            setMatchweekFilter('');
            setTeamFilter('');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((fx) => {
            const isFin = fx.status === 'FINISHED';
            const isLive = fx.status === 'LIVE';
            const accents = resolveMatchupUiAccents(
              { teamId: fx.home_team_id, primaryColor: fx.home_color, secondaryColor: fx.home_secondary },
              { teamId: fx.away_team_id, primaryColor: fx.away_color, secondaryColor: fx.away_secondary },
            );
            const stadiumCap = CLUB_IDENTITY_META[fx.home_team_id]?.capacity;
            const statusText = isLive
              ? `LIVE ${fx.live_clock || ''}`.trim()
              : isFin
              ? 'FULL TIME'
              : 'UPCOMING';
            return (
              <div
                key={fx.id}
                className="rounded-xl floodlit-card p-4 flex flex-col justify-between gap-3 transition-transform hover:-translate-y-0.5 relative overflow-hidden"
                style={{
                  backgroundImage: `linear-gradient(105deg, ${accents.homeAccent}14 0%, transparent 45%, ${accents.awayAccent}14 100%)`,
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8] tabular-nums">
                  <span className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-[#00D9FF]">MW {fx.matchweek}</span>
                    <span aria-hidden="true">·</span>
                    <span className={`font-mono font-bold ${isLive ? 'text-[#EF4444]' : isFin ? 'text-[#C6FF38]' : 'text-[#00D9FF]'}`}>
                      {statusText}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {new Date(fx.kickoff_utc).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </span>
                  <span className="truncate max-w-full sm:max-w-[44%]">
                    {fx.venue}
                    {stadiumCap ? ` (${Math.round(stadiumCap / 1000)}k)` : ''}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 sm:gap-3 py-1">
                  <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
                    <ClubKitBadge
                      teamId={fx.home_team_id}
                      primaryColor={fx.home_color}
                      secondaryColor={fx.home_secondary}
                      tla={fx.home_tla}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <ClubTlaBadge
                          teamId={fx.home_team_id}
                          tla={fx.home_tla}
                          primaryColor={fx.home_color}
                          secondaryColor={fx.home_secondary}
                          size="sm"
                          className="hidden sm:inline-flex"
                        />
                        <span className="font-display text-sm sm:text-base font-bold text-[#F4F7FA] truncate">
                          {fx.home_short}
                        </span>
                      </div>
                      <div className="text-[10px] font-mono font-bold mt-0.5" style={{ color: accents.homeAccent }}>
                        HOME
                      </div>
                    </div>
                  </div>

                  {isFin || isLive ? (
                    <div className="font-mono text-base sm:text-lg font-extrabold text-[#F4F7FA] tabular-nums px-2.5 sm:px-3 py-1 rounded-lg bg-[#0F1A2B] border border-[#253650] shrink-0">
                      {fx.home_goals ?? 0} – {fx.away_goals ?? 0}
                    </div>
                  ) : (
                    <div className="text-xs font-mono font-bold text-[#C6FF38] px-2.5 py-1 rounded bg-[#0F1A2B] border border-[#253650] shrink-0">
                      VS
                    </div>
                  )}

                  <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 justify-end text-right">
                    <div className="min-w-0">
                      <div className="flex items-center justify-end gap-1.5">
                        <span className="font-display text-sm sm:text-base font-bold text-[#F4F7FA] truncate">
                          {fx.away_short}
                        </span>
                        <ClubTlaBadge
                          teamId={fx.away_team_id}
                          tla={fx.away_tla}
                          primaryColor={fx.away_color}
                          secondaryColor={fx.away_secondary}
                          size="sm"
                          className="hidden sm:inline-flex"
                        />
                      </div>
                      <div className="text-[10px] font-mono font-bold mt-0.5" style={{ color: accents.awayAccent }}>
                        {accents.isAwayKit ? 'AWAY ALT' : 'AWAY'}
                      </div>
                    </div>
                    <ClubKitBadge
                      teamId={fx.away_team_id}
                      primaryColor={fx.away_color}
                      secondaryColor={fx.away_secondary}
                      tla={fx.away_tla}
                      size="sm"
                      isAway={accents.isAwayKit}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#253650] text-xs tabular-nums">
                  {fx.prob_home !== null && fx.prob_draw !== null && fx.prob_away !== null ? (
                    <div className="font-mono text-[#94A3B8] flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold" style={{ color: accents.homeAccent }}>
                        {fx.home_tla} {Math.round(fx.prob_home * 100)}%
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>Draw {Math.round(fx.prob_draw * 100)}%</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-semibold" style={{ color: accents.awayAccent }}>
                        {fx.away_tla} {Math.round(fx.prob_away * 100)}%
                      </span>
                      {fx.home_xg !== null && fx.away_xg !== null && (
                        <span className="text-[#94A3B8]">({fx.home_xg.toFixed(2)}–{fx.away_xg.toFixed(2)} xG)</span>
                      )}
                    </div>
                  ) : (
                    <span className="text-[#94A3B8]">Model pending</span>
                  )}

                  <div className="flex items-center gap-3">
                    <Link
                      to={`/match-center/${fx.id}`}
                      onClick={() => setSelectedFixtureId(fx.id)}
                      className="text-[#00D9FF] hover:text-[#C6FF38] font-semibold whitespace-nowrap py-1"
                    >
                      Match Center →
                    </Link>
                    <Link
                      to={`/simulation?fixture=${fx.id}`}
                      onClick={() => setSelectedFixtureId(fx.id)}
                      className="text-[#94A3B8] hover:text-[#F4F7FA] whitespace-nowrap py-1"
                    >
                      3D Arena
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
