import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Info, Search, Users } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api';
import { useAppPreferences } from '../lib/quality';
import { DataFreshnessStrip, EmptyState, LoadingSkeleton } from '../components/common/DataFreshnessStrip';
import { ClubKitBadge, resolveVisibleUiAccent } from '../components/common/FootballMotifs';

export const PlayersPage: React.FC = () => {
  const { selectedTeamId, setSelectedTeamId } = useAppPreferences();
  const [posFilter, setPosFilter] = useState<'ALL' | 'GK' | 'DEF' | 'MID' | 'FWD'>('ALL');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'xg_share' | 'xga_impact' | 'shirt_number'>('xg_share');

  const statusQuery = useQuery({ queryKey: ['data-status'], queryFn: api.getDataStatus });
  const standingsQuery = useQuery({ queryKey: ['standings'], queryFn: api.getStandings });
  const teamQuery = useQuery({
    queryKey: ['team-detail', selectedTeamId],
    queryFn: () => api.getTeamDetail(selectedTeamId),
  });

  const teams = standingsQuery.data?.standings || [];
  const team = teamQuery.data?.team;
  const players = teamQuery.data?.players || [];

  const accentHex = team
    ? resolveVisibleUiAccent(team.id, team.primary_color, team.secondary_color)
    : '#00D9FF';

  const filteredPlayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return players
      .filter((p) => (posFilter === 'ALL' ? true : p.position === posFilter))
      .filter((p) => (q ? p.name.toLowerCase().includes(q) || p.short_name.toLowerCase().includes(q) : true))
      .sort((a, b) => {
        if (sortBy === 'shirt_number') return a.shirt_number - b.shirt_number;
        return b[sortBy] - a[sortBy];
      });
  }, [players, posFilter, search, sortBy]);

  const chartData = useMemo(
    () =>
      [...players]
        .sort((a, b) => b.xg_share - a.xg_share)
        .slice(0, 10)
        .map((p) => ({
          name: p.short_name,
          attSharePct: Number((p.xg_share * 100).toFixed(1)),
          defImpactPct: Number((p.xga_impact * 100).toFixed(1)),
        })),
    [players],
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00D9FF]">
            PITCH//IQ Squad Intelligence
          </div>
          <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#F4F7FA]">
            Player Analytics &amp; Model Priors
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Inspect synced 2026–27 club squads, positional roles, and attacking/defensive model contribution priors.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {team && (
            <ClubKitBadge
              teamId={team.id}
              primaryColor={team.primary_color}
              secondaryColor={team.secondary_color}
              tla={team.tla}
              size="sm"
            />
          )}
          <select
            aria-label="Select Club Roster"
            value={selectedTeamId}
            onChange={(e) => setSelectedTeamId(e.target.value)}
            className="rounded-lg bg-[#0F1A2B] border border-[#253650] px-3 py-2 text-xs text-[#F4F7FA] min-h-[40px]"
          >
            {teams.map((t) => (
              <option key={t.team_id} value={t.team_id}>
                {t.short_name}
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

      {/* Honest Data Scope Notice */}
      <div className="rounded-xl bg-[#0F1A2B] border border-[#253650] px-4 py-3 text-xs text-[#94A3B8] flex items-start gap-2.5">
        <Info className="w-4 h-4 text-[#00D9FF] shrink-0 mt-0.5" />
        <span>
          Displays verified 2026–27 ESPN roster names, shirt numbers, positions, and model What-If impact shares (<code className="text-[#C6FF38]">xg_share</code> / <code className="text-[#00D9FF]">xga_impact</code>). Individual per-90 goals/assists/shots are excluded where not supplied by the free-tier public feed.
        </span>
      </div>

      {teamQuery.isLoading ? (
        <LoadingSkeleton rows={5} height="h-16" />
      ) : teamQuery.isError || !team ? (
        <EmptyState
          title="Unable to Load Club Roster"
          description={(teamQuery.error as Error)?.message || 'Player roster fetch failed.'}
          actionLabel="Retry"
          onAction={() => teamQuery.refetch()}
        />
      ) : (
        <>
          {/* Filter & Search Toolbar */}
          <div className="rounded-xl floodlit-card p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0F1A2B] border border-[#253650]">
              {(['ALL', 'GK', 'DEF', 'MID', 'FWD'] as const).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => setPosFilter(pos)}
                  className={`px-3 py-1.5 rounded-md text-xs font-mono min-h-[34px] ${
                    posFilter === pos
                      ? 'bg-[#C6FF38] text-[#080D16] font-bold'
                      : 'text-[#94A3B8] hover:text-[#F4F7FA]'
                  }`}
                >
                  {pos}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
              <div className="flex items-center gap-2 rounded-lg bg-[#0F1A2B] border border-[#253650] px-3 py-1.5 flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-[#94A3B8]" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search squad player..."
                  className="bg-transparent text-xs text-[#F4F7FA] placeholder:text-[#94A3B8] focus:outline-none w-full"
                />
              </div>

              <select
                aria-label="Sort players"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'xg_share' | 'xga_impact' | 'shirt_number')}
                className="rounded-lg bg-[#0F1A2B] border border-[#253650] px-3 py-2 text-xs text-[#F4F7FA] min-h-[36px]"
              >
                <option value="xg_share">Sort: Attacking Share</option>
                <option value="xga_impact">Sort: Defensive Impact</option>
                <option value="shirt_number">Sort: Shirt Number</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Squad Table */}
            <div className="lg:col-span-7 rounded-xl floodlit-card p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-lg font-bold text-[#F4F7FA] flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#C6FF38]" />
                  {team.name} Registered Squad ({filteredPlayers.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs tabular-nums">
                  <thead>
                    <tr className="border-b border-[#253650] text-[#94A3B8]">
                      <th className="py-2 pr-2">#</th>
                      <th className="py-2 px-2">Player</th>
                      <th className="py-2 px-2">Pos</th>
                      <th className="py-2 px-2 text-right">Attack Prior</th>
                      <th className="py-2 pl-2 text-right">Defense Prior</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPlayers.map((p) => (
                      <tr key={p.id} className="border-b border-[#253650]/50 hover:bg-[#0F1A2B]/60">
                        <td className="py-2.5 pr-2 font-mono font-bold" style={{ color: accentHex }}>
                          #{p.shirt_number}
                        </td>
                        <td className="py-2.5 px-2 font-medium text-[#F4F7FA]">{p.name}</td>
                        <td className="py-2.5 px-2 font-mono text-[#00D9FF]">{p.position}</td>
                        <td className="py-2.5 px-2 text-right font-mono text-[#C6FF38]">
                          {(p.xg_share * 100).toFixed(1)}%
                        </td>
                        <td className="py-2.5 pl-2 text-right font-mono text-[#94A3B8]">
                          {(p.xga_impact * 100).toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Chart */}
            <div className="lg:col-span-5 rounded-xl floodlit-card p-5 flex flex-col">
              <h2 className="font-display text-lg font-bold text-[#F4F7FA]">
                Top Model Impact Shares ({team.short_name})
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5 mb-4">
                Relative What-If weighting when evaluating squad absences.
              </p>
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} layout="vertical" margin={{ left: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                    <XAxis type="number" stroke="#94A3B8" fontSize={11} unit="%" />
                    <YAxis type="category" dataKey="name" stroke="#94A3B8" fontSize={11} width={90} />
                    <Tooltip
                      contentStyle={{ backgroundColor: '#0F1A2B', borderColor: '#253650', fontSize: '12px', color: '#F4F7FA' }}
                    />
                    <Bar dataKey="attSharePct" name="Attack Share %" fill={accentHex} radius={[0, 4, 4, 0]} />
                    <Bar dataKey="defImpactPct" name="Def Impact %" fill="#00D9FF" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
