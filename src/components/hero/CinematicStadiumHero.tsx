import React, { useMemo, useState } from 'react';
import { ArrowRight, CalendarDays, Compass, Send, ShieldHalf, Sparkles, Sliders } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAppPreferences } from '../../lib/quality';
import type { DataStatus, FixtureItem, PredictionData, StandingRow } from '../../types/tactical';
import {
  CLUB_IDENTITY_META,
  ClubKitBadge,
  SoccerBallEmblem,
  hexToRgba,
  resolveMatchupUiAccents,
} from '../common/FootballMotifs';
import { StadiumHeroCanvas3D } from './StadiumHeroCanvas3D';

interface CinematicStadiumHeroProps {
  standings: StandingRow[];
  featuredFixture?: FixtureItem;
  dataStatus?: DataStatus;
  onPredictPair: (homeId: string, awayId: string) => void;
  quickPairPrediction?: {
    homeShort: string;
    awayShort: string;
    prediction: PredictionData;
  } | null;
  isPredictingPair?: boolean;
  onScrollToShelf: () => void;
  onToggleDashboard: () => void;
  dashboardOpen: boolean;
}

export const CinematicStadiumHero: React.FC<CinematicStadiumHeroProps> = ({
  standings,
  featuredFixture,
  dataStatus,
  onPredictPair,
  quickPairPrediction,
  isPredictingPair = false,
  onScrollToShelf,
  onToggleDashboard,
  dashboardOpen,
}) => {
  const navigate = useNavigate();
  const { use3D, prefersReducedMotion, reportWebglFailed } = useAppPreferences();
  const [homeId, setHomeId] = useState(featuredFixture?.home_team_id || 'arsenal');
  const [awayId, setAwayId] = useState(featuredFixture?.away_team_id || 'man-city');

  const clubsList = useMemo(() => {
    if (standings.length > 0) return standings;
    return [
      { team_id: 'arsenal', short_name: 'Arsenal', tla: 'ARS', primary_color: '#EF0107', secondary_color: '#FFFFFF' },
      { team_id: 'man-city', short_name: 'Man City', tla: 'MCI', primary_color: '#6CABDD', secondary_color: '#1C2C5B' },
      { team_id: 'liverpool', short_name: 'Liverpool', tla: 'LIV', primary_color: '#C8102E', secondary_color: '#F6EB61' },
      { team_id: 'chelsea', short_name: 'Chelsea', tla: 'CHE', primary_color: '#034694', secondary_color: '#FFFFFF' },
    ] as StandingRow[];
  }, [standings]);

  const selectedHomeClub = clubsList.find((c) => c.team_id === homeId) || clubsList[0];
  const selectedAwayClub = clubsList.find((c) => c.team_id === awayId) || clubsList[1] || clubsList[0];

  const heroAccents = useMemo(
    () =>
      resolveMatchupUiAccents(
        {
          teamId: selectedHomeClub?.team_id,
          primaryColor: selectedHomeClub?.primary_color || '#EF0107',
          secondaryColor: selectedHomeClub?.secondary_color || '#FFFFFF',
        },
        {
          teamId: selectedAwayClub?.team_id,
          primaryColor: selectedAwayClub?.primary_color || '#6CABDD',
          secondaryColor: selectedAwayClub?.secondary_color || '#1C2C5B',
        },
      ),
    [selectedHomeClub, selectedAwayClub],
  );

  const homeStadiumMeta = CLUB_IDENTITY_META[homeId];
  const engineLabel = dataStatus?.xg_available
    ? 'xG Blended + Elo Hybrid'
    : 'Goals-Based Poisson + Elo';

  const activeWebgl = use3D && !prefersReducedMotion;

  return (
    <section
      className="relative w-full min-h-[540px] sm:min-h-[600px] overflow-hidden rounded-2xl border border-[#243652] bg-[#080D16] shadow-[0_24px_80px_rgba(4,8,16,0.75)] select-none"
      aria-label="PITCH//IQ Midnight Stadium Hero"
    >
      {/* Background: Procedural Three.js Night Stadium or Static 2D Turf Backdrop */}
      <div className="absolute inset-0 z-0">
        {activeWebgl ? (
          <StadiumHeroCanvas3D
            homeColor={heroAccents.homeAccent}
            awayColor={heroAccents.awayAccent}
            onWebglFailed={reportWebglFailed}
          />
        ) : (
          <div className="w-full h-full relative bg-[#080D16]">
            <div
              className="absolute inset-0"
              style={{
                background: `radial-gradient(ellipse 68% 54% at 22% 28%, ${hexToRgba(heroAccents.homeAccent, 0.2)}, transparent 70%), radial-gradient(ellipse 64% 52% at 78% 30%, ${hexToRgba(heroAccents.awayAccent, 0.18)}, transparent 72%), linear-gradient(180deg, #0B1322 0%, #080D16 100%)`,
              }}
            />
            <svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" className="w-full h-full opacity-25" aria-hidden="true">
              <g stroke="#C6FF38" strokeWidth="1.8" fill="none">
                <rect x="120" y="90" width="960" height="420" />
                <line x1="600" y1="90" x2="600" y2="510" />
                <circle cx="600" cy="300" r="82" />
                <rect x="120" y="180" width="140" height="240" />
                <rect x="940" y="180" width="140" height="240" />
              </g>
            </svg>
          </div>
        )}
      </div>

      {/* Subtle directional gradient scrim so text stays crystal clear without backdrop-filter over WebGL */}
      <div
        aria-hidden="true"
        className="absolute inset-0 z-10 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(8,13,22,0.92) 0%, rgba(8,13,22,0.72) 52%, rgba(8,13,22,0.45) 100%), linear-gradient(180deg, rgba(8,13,22,0.45) 0%, rgba(8,13,22,0.2) 55%, rgba(8,13,22,0.95) 100%)',
        }}
      />

      {/* Main Content Container */}
      <div className="relative z-20 px-5 sm:px-8 lg:px-10 pt-7 pb-6 flex flex-col justify-between min-h-[540px] sm:min-h-[600px] gap-8">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          {/* Left Hero Copy + Dual CTAs */}
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#C6FF38]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>PITCH//IQ · 2026–27 Premier League Intelligence</span>
            </div>

            <h1 className="mt-3 font-display font-extrabold tracking-tight text-[#F4F7FA] uppercase leading-[0.94] text-[clamp(2.5rem,6vw,4.75rem)]">
              THE GAME BEFORE
              <br />
              <span className="text-[#C6FF38]">THE GAME.</span>
            </h1>

            <p className="mt-3.5 text-sm sm:text-base text-[#94A3B8] max-w-xl leading-relaxed">
              Calibrated Poisson + Dixon-Coles match distributions, sequential club Elo, 3D tactical phase morphing, and seeded Monte Carlo season forecasting.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => navigate(featuredFixture ? `/match-center/${featuredFixture.id}` : '/match-center')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#C6FF38] text-[#080D16] text-xs sm:text-sm font-bold uppercase tracking-wider hover:opacity-90 transition-opacity shadow-[0_8px_28px_rgba(198,255,56,0.25)] min-h-[44px]"
              >
                Enter Match Center
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => navigate('/tactical-lab')}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#15243A] border border-[#243652] text-[#F4F7FA] text-xs sm:text-sm font-semibold hover:border-[#00D9FF] hover:text-[#00D9FF] transition-colors min-h-[44px]"
              >
                <Sliders className="w-4 h-4" />
                Explore Tactical Lab
              </button>

              <button
                type="button"
                onClick={onToggleDashboard}
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#0F1A2B] border border-[#243652] text-[#94A3B8] text-xs sm:text-sm font-medium hover:text-[#F4F7FA] transition-colors min-h-[44px]"
              >
                {dashboardOpen ? 'Hide Matchweek Desk' : 'Live Matchweek Desk'}
              </button>
            </div>
          </div>

          {/* Right Spotlight Fixture Card (Honest Data Context Only) */}
          {featuredFixture && (
            <div className="w-full lg:w-[340px] shrink-0 rounded-xl bg-[#0F1A2B]/95 border border-[#243652] p-4 shadow-xl">
              <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider">
                <span className={featuredFixture.status === 'LIVE' ? 'text-[#EF4444] font-bold' : 'text-[#00D9FF] font-semibold'}>
                  {featuredFixture.status === 'LIVE' ? `LIVE ${featuredFixture.live_clock || ''}` : `Spotlight · MW ${featuredFixture.matchweek}`}
                </span>
                <span className="text-[#94A3B8] truncate max-w-[160px]">{homeStadiumMeta?.stadium || featuredFixture.venue}</span>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <ClubKitBadge
                    teamId={featuredFixture.home_team_id}
                    primaryColor={featuredFixture.home_color}
                    secondaryColor={featuredFixture.home_secondary || '#F4F7FA'}
                    tla={featuredFixture.home_tla}
                    size="sm"
                  />
                  <span className="font-display font-bold text-base text-[#F4F7FA] truncate">{featuredFixture.home_short}</span>
                </div>
                <span className="font-mono text-xs text-[#94A3B8] shrink-0">
                  {featuredFixture.status === 'LIVE' || featuredFixture.status === 'FINISHED'
                    ? `${featuredFixture.home_goals ?? 0}–${featuredFixture.away_goals ?? 0}`
                    : 'VS'}
                </span>
                <div className="flex items-center gap-2 min-w-0 justify-end">
                  <span className="font-display font-bold text-base text-[#F4F7FA] truncate">{featuredFixture.away_short}</span>
                  <ClubKitBadge
                    teamId={featuredFixture.away_team_id}
                    primaryColor={featuredFixture.away_color}
                    secondaryColor={featuredFixture.away_secondary || '#F4F7FA'}
                    tla={featuredFixture.away_tla}
                    size="sm"
                  />
                </div>
              </div>

              {featuredFixture.prob_home !== null && featuredFixture.prob_draw !== null && featuredFixture.prob_away !== null && (
                <div className="mt-3 pt-3 border-t border-[#243652] flex items-center justify-between font-mono text-xs tabular-nums">
                  <span style={{ color: heroAccents.homeAccent }}>H {(featuredFixture.prob_home * 100).toFixed(0)}%</span>
                  <span className="text-[#94A3B8]">D {(featuredFixture.prob_draw * 100).toFixed(0)}%</span>
                  <span style={{ color: heroAccents.awayAccent }}>A {(featuredFixture.prob_away * 100).toFixed(0)}%</span>
                </div>
              )}

              <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-[#94A3B8] tabular-nums">
                <span>Model xG: {featuredFixture.home_xg?.toFixed(2) ?? '—'} – {featuredFixture.away_xg?.toFixed(2) ?? '—'}</span>
                <button
                  type="button"
                  onClick={() => navigate(`/simulation?fixture=${featuredFixture.id}`)}
                  className="text-[#C6FF38] hover:underline"
                >
                  3D Arena →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Instant Matchup Predictor Bar (solid surface, zero backdrop-blur over WebGL) */}
        <div className="w-full max-w-4xl">
          <div className="rounded-2xl bg-[#0F1A2B] border border-[#243652] px-3 py-2.5 sm:px-4 grid grid-cols-2 md:flex md:flex-row md:items-center gap-2.5 shadow-2xl">
            <div className="md:flex-1 rounded-xl px-3 py-2 bg-[#15243A] border border-[#243652] flex items-center gap-2.5">
              {selectedHomeClub && (
                <ClubKitBadge
                  teamId={selectedHomeClub.team_id}
                  primaryColor={selectedHomeClub.primary_color}
                  secondaryColor={selectedHomeClub.secondary_color}
                  tla={selectedHomeClub.tla}
                  size="xs"
                />
              )}
              <div className="min-w-0 flex-1">
                <label htmlFor="hero-home-club" className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider" style={{ color: heroAccents.homeAccent }}>
                  <Compass className="w-3 h-3" />
                  Home Club
                </label>
                <select
                  id="hero-home-club"
                  value={homeId}
                  onChange={(e) => setHomeId(e.target.value)}
                  className="mt-0.5 w-full bg-transparent text-xs font-semibold text-[#F4F7FA] focus:outline-none cursor-pointer"
                >
                  {clubsList.map((c) => (
                    <option key={c.team_id} value={c.team_id} disabled={c.team_id === awayId} className="bg-[#0F1A2B] text-[#F4F7FA]">
                      {c.short_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="md:flex-1 rounded-xl px-3 py-2 bg-[#15243A] border border-[#243652] flex items-center gap-2.5">
              {selectedAwayClub && (
                <ClubKitBadge
                  teamId={selectedAwayClub.team_id}
                  primaryColor={selectedAwayClub.primary_color}
                  secondaryColor={selectedAwayClub.secondary_color}
                  tla={selectedAwayClub.tla}
                  size="xs"
                  isAway={heroAccents.isAwayKit}
                />
              )}
              <div className="min-w-0 flex-1">
                <label htmlFor="hero-away-club" className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider" style={{ color: heroAccents.awayAccent }}>
                  <ShieldHalf className="w-3 h-3" />
                  Away Club
                </label>
                <select
                  id="hero-away-club"
                  value={awayId}
                  onChange={(e) => setAwayId(e.target.value)}
                  className="mt-0.5 w-full bg-transparent text-xs font-semibold text-[#F4F7FA] focus:outline-none cursor-pointer"
                >
                  {clubsList.map((c) => (
                    <option key={c.team_id} value={c.team_id} disabled={c.team_id === homeId} className="bg-[#0F1A2B] text-[#F4F7FA]">
                      {c.short_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="hidden lg:flex items-center gap-2 px-3 py-2 rounded-xl bg-[#15243A]/70 border border-[#243652] text-xs">
              <CalendarDays className="w-4 h-4 text-[#00D9FF] shrink-0" />
              <div>
                <div className="font-mono text-[10px] uppercase tracking-wider text-[#94A3B8]">Model</div>
                <div className="font-medium text-[#F4F7FA] whitespace-nowrap">{engineLabel}</div>
              </div>
            </div>

            <div className="col-span-2 md:col-span-1 flex items-center gap-2 justify-end">
              <button
                type="button"
                disabled={homeId === awayId || isPredictingPair}
                onClick={() => {
                  onPredictPair(homeId, awayId);
                  onScrollToShelf();
                }}
                aria-label="Compute Python prediction"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C6FF38] text-[#080D16] font-bold text-xs uppercase tracking-wider hover:opacity-90 disabled:opacity-45 min-h-[42px]"
              >
                <Send className="w-3.5 h-3.5" />
                {isPredictingPair ? 'Running...' : 'Predict Pair'}
              </button>
            </div>
          </div>

          {quickPairPrediction && (
            <div className="mt-2 rounded-xl bg-[#0F1A2B] border border-[#C6FF38]/40 px-4 py-2 text-xs text-[#F4F7FA] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-medium">
                <SoccerBallEmblem size={18} />
                <span>
                  Probabilistic Estimate:{' '}
                  <strong style={{ color: heroAccents.homeAccent }}>{quickPairPrediction.homeShort}</strong>{' '}
                  <span className="font-mono text-[#C6FF38]">{quickPairPrediction.prediction.home_xg.toFixed(2)}</span>{' '}
                  –{' '}
                  <span className="font-mono text-[#F4F7FA]">{quickPairPrediction.prediction.away_xg.toFixed(2)}</span>{' '}
                  <strong style={{ color: heroAccents.awayAccent }}>{quickPairPrediction.awayShort}</strong>
                </span>
              </div>
              <div className="flex items-center gap-4 font-mono tabular-nums">
                <span style={{ color: heroAccents.homeAccent }} className="font-bold">
                  H {(quickPairPrediction.prediction.prob_home * 100).toFixed(0)}%
                </span>
                <span className="text-[#94A3B8]">
                  D {(quickPairPrediction.prediction.prob_draw * 100).toFixed(0)}%
                </span>
                <span style={{ color: heroAccents.awayAccent }} className="font-bold">
                  A {(quickPairPrediction.prediction.prob_away * 100).toFixed(0)}%
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
