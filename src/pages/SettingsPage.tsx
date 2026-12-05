import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Cpu, Database, Heart, RefreshCw, ShieldCheck, Sliders } from 'lucide-react';
import { ALL_REGISTERED_CLUBS } from '../config/clubs';
import { api } from '../lib/api';
import { useAppPreferences } from '../lib/quality';
import { useAppStore, type GraphicsQualityPreset } from '../stores/useAppStore';
import { ClubTlaBadge } from '../components/common/FootballMotifs';
import { DataFreshnessStrip } from '../components/common/DataFreshnessStrip';
import { useToast } from '../components/common/ToastProvider';

const QUALITY_OPTIONS: Array<{ id: GraphicsQualityPreset; label: string; desc: string }> = [
  { id: 'ultra', label: 'Ultra 3D', desc: 'Full WebGL Stadium, 3D Match Arena, anti-aliased shadows' },
  { id: 'high', label: 'High 3D (Default)', desc: 'Full WebGL 3D scenes with balanced pixel ratio' },
  { id: 'balanced', label: 'Balanced 3D', desc: 'Interactive 3D pitch & arena tuned for laptops' },
  { id: 'low', label: '2D Vector Mode', desc: 'Forces clean 2D SVG pitch & arena rendering (no WebGL)' },
  { id: 'reduced_motion', label: 'Reduced Motion', desc: 'Disables WebGL auto-motion and animated transitions' },
];

export const SettingsPage: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const { use3D, isSoftwareGl, prefersReducedMotion, selectedTeamId, setSelectedTeamId } =
    useAppPreferences();

  const graphicsQuality = useAppStore((s) => s.graphicsQuality);
  const setGraphicsQuality = useAppStore((s) => s.setGraphicsQuality);
  const favoriteClubIds = useAppStore((s) => s.favoriteClubIds);
  const toggleFavoriteClub = useAppStore((s) => s.toggleFavoriteClub);
  const simulationSeed = useAppStore((s) => s.simulationSeed);
  const setSimulationSeed = useAppStore((s) => s.setSimulationSeed);

  const statusQuery = useQuery({ queryKey: ['data-status'], queryFn: api.getDataStatus });

  const refreshMutation = useMutation({
    mutationFn: () => api.refreshData(),
    onSuccess: (res) => {
      qc.invalidateQueries();
      pushToast({
        variant: 'success',
        title: 'Premier League Feed Refreshed',
        description: `${res.status.fixtures_total} fixtures synchronized from ${res.status.provider}.`,
      });
    },
    onError: (err: Error) => {
      pushToast({
        variant: 'error',
        title: 'Sync Failed',
        description: err.message,
      });
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00D9FF]">
          PITCH//IQ Workspace Preferences
        </div>
        <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#F4F7FA]">
          Settings &amp; Graphics Engine
        </h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Configure WebGL 3D quality, focus &amp; favorite Premier League clubs, deterministic simulation seed, and live provider sync.
        </p>
      </div>

      <DataFreshnessStrip
        status={statusQuery.data}
        isLoading={statusQuery.isLoading}
        error={statusQuery.error as Error | null}
        onRefresh={() => refreshMutation.mutate()}
        isRefreshing={refreshMutation.isPending}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Graphics & Rendering Settings */}
        <section className="lg:col-span-6 rounded-xl floodlit-card p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#F4F7FA] flex items-center gap-2">
              <Cpu className="w-4 h-4 text-[#C6FF38]" />
              Graphics Quality &amp; Motion
            </h2>
            <span className="font-mono text-[11px] text-[#00D9FF]">
              {use3D ? '3D Active' : '2D Fallback'} {isSoftwareGl ? '· Software GL' : ''}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            {QUALITY_OPTIONS.map((opt) => {
              const active = graphicsQuality === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGraphicsQuality(opt.id)}
                  className={`text-left rounded-xl p-3 border transition-colors ${
                    active
                      ? 'bg-[#0F1A2B] border-[#C6FF38] text-[#F4F7FA]'
                      : 'bg-[#080D16]/60 border-[#253650] text-[#94A3B8] hover:text-[#F4F7FA]'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span>{opt.label}</span>
                    {active && <span className="font-mono text-[#C6FF38]">ACTIVE</span>}
                  </div>
                  <div className="text-[11px] text-[#94A3B8] mt-0.5">{opt.desc}</div>
                </button>
              );
            })}
          </div>

          {prefersReducedMotion && (
            <div className="rounded-lg bg-[#0F1A2B] border border-[#253650] p-3 text-xs text-[#94A3B8]">
              Reduced motion is active via OS preference or quality preset. All 3D cameras and heavy transitions fall back safely to static 2D layouts.
            </div>
          )}
        </section>

        {/* Simulation Seed & Focus Club */}
        <section className="lg:col-span-6 flex flex-col gap-6">
          <div className="rounded-xl floodlit-card p-5 flex flex-col gap-4">
            <h2 className="font-display text-lg font-bold text-[#F4F7FA] flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#00D9FF]" />
              Simulation &amp; Focus Club Defaults
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label htmlFor="settings-focus-club" className="block text-[#94A3B8] mb-1.5">
                  Primary Focus Club
                </label>
                <select
                  id="settings-focus-club"
                  value={selectedTeamId}
                  onChange={(e) => setSelectedTeamId(e.target.value)}
                  className="w-full rounded-lg bg-[#0F1A2B] border border-[#253650] px-3 py-2 text-xs text-[#F4F7FA] min-h-[38px]"
                >
                  {ALL_REGISTERED_CLUBS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.displayName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="settings-sim-seed" className="block text-[#94A3B8] mb-1.5">
                  Default Monte Carlo / Arena Seed
                </label>
                <input
                  id="settings-sim-seed"
                  type="number"
                  min={1}
                  max={99999999}
                  value={simulationSeed}
                  onChange={(e) => setSimulationSeed(Math.max(1, Number(e.target.value) || 202627))}
                  className="w-full rounded-lg bg-[#0F1A2B] border border-[#253650] px-3 py-2 text-xs font-mono text-[#F4F7FA] min-h-[38px]"
                />
              </div>
            </div>
          </div>

          {/* Data Feed & Security Posture (no client API key inputs) */}
          <div className="rounded-xl floodlit-card p-5 flex flex-col gap-3 text-xs">
            <h2 className="font-display text-lg font-bold text-[#F4F7FA] flex items-center gap-2">
              <Database className="w-4 h-4 text-[#C6FF38]" />
              Data Synchronization &amp; Server Secrets
            </h2>
            <p className="text-[#94A3B8] leading-relaxed">
              Active provider: <strong className="text-[#F4F7FA]">{statusQuery.data?.provider || 'espn-live'}</strong> · Season:{' '}
              <strong className="text-[#F4F7FA]">{statusQuery.data?.season.label || '2026–27'}</strong>
            </p>
            <div className="rounded-lg bg-[#0F1A2B] border border-[#253650] p-3 flex items-start gap-2.5 text-[#94A3B8]">
              <ShieldCheck className="w-4 h-4 text-[#00D9FF] shrink-0 mt-0.5" />
              <span>
                External credentials (<code className="text-[#C6FF38]">GEMINI_API_KEY</code> and optional <code className="text-[#00D9FF]">FOOTBALL_DATA_API_KEY</code>) are managed strictly server-side via environment secrets and are never entered or stored in browser state.
              </span>
            </div>
            <div>
              <button
                type="button"
                onClick={() => refreshMutation.mutate()}
                disabled={refreshMutation.isPending}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C6FF38] text-[#080D16] text-xs font-bold hover:opacity-90 min-h-[38px]"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshMutation.isPending ? 'animate-spin' : ''}`} />
                {refreshMutation.isPending ? 'Synchronizing...' : 'Trigger Live Feed Sync'}
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Favorite Clubs Grid */}
      <section className="rounded-xl floodlit-card p-5">
        <h2 className="font-display text-lg font-bold text-[#F4F7FA] flex items-center gap-2 mb-3">
          <Heart className="w-4 h-4 text-[#C6FF38]" />
          Followed Clubs ({favoriteClubIds.length} Selected)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
          {ALL_REGISTERED_CLUBS.map((club) => {
            const isFav = favoriteClubIds.includes(club.id);
            return (
              <button
                key={club.id}
                type="button"
                onClick={() => toggleFavoriteClub(club.id)}
                className={`flex items-center gap-2 p-2.5 rounded-xl border text-left transition-colors ${
                  isFav
                    ? 'bg-[#0F1A2B] border-[#C6FF38] text-[#F4F7FA]'
                    : 'bg-[#080D16]/60 border-[#253650] text-[#94A3B8] hover:text-[#F4F7FA]'
                }`}
              >
                <ClubTlaBadge
                  teamId={club.id}
                  tla={club.tla}
                  primaryColor={club.primaryColor}
                  secondaryColor={club.secondaryColor}
                  size="sm"
                />
                <span className="text-xs font-medium truncate">{club.shortName}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
