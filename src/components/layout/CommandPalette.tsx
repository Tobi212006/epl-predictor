import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart2,
  BookOpen,
  Bot,
  CalendarDays,
  Compass,
  Dices,
  History,
  LayoutDashboard,
  Search,
  Settings,
  ShieldHalf,
  Users,
  X,
} from 'lucide-react';
import { useAppStore } from '../../stores/useAppStore';
import { useAppPreferences } from '../../lib/quality';
import type { FixtureItem, StandingRow } from '../../types/tactical';

interface CommandPaletteProps {
  clubs: Array<{ team_id: string; short_name: string; tla: string }>;
  standings?: StandingRow[];
  fixtures?: FixtureItem[];
}

const ROUTE_COMMANDS = [
  { label: 'Command Center', path: '/', keywords: 'home dashboard overview', icon: LayoutDashboard },
  { label: 'Match Center', path: '/match-center', keywords: 'match prediction scoreline', icon: Compass },
  { label: 'Prediction Engine', path: '/predictions', keywords: 'fixtures poisson odds probability', icon: CalendarDays },
  { label: 'Tactical Lab (2D & 3D)', path: '/tactical-lab', keywords: 'formation whiteboard press tactics', icon: ShieldHalf },
  { label: '3D Match Simulation Arena', path: '/simulation', keywords: 'match flow 3d replay camera simulation', icon: Activity },
  { label: 'Club Intelligence', path: '/clubs', keywords: 'clubs teams manager dna clash comparison', icon: BarChart2 },
  { label: 'Player Analytics', path: '/players', keywords: 'players squad roster heatmap', icon: Users },
  { label: 'Season Simulator (Monte Carlo)', path: '/season-simulator', keywords: 'table simulation monte carlo title relegation', icon: Dices },
  { label: 'Historical Analysis', path: '/historical', keywords: 'history form goals trends chart', icon: History },
  { label: 'AI Football Analyst', path: '/analyst', keywords: 'ai gemini tactical assistant chat', icon: Bot },
  { label: 'Model Performance', path: '/model-performance', keywords: 'calibration brier log loss methodology', icon: BookOpen },
  { label: 'Settings & Graphics', path: '/settings', keywords: 'quality graphics preferences reduced motion', icon: Settings },
];

export const CommandPalette: React.FC<CommandPaletteProps> = ({ clubs, fixtures = [] }) => {
  const navigate = useNavigate();
  const { setSelectedTeamId, setSelectedFixtureId } = useAppPreferences();
  const open = useAppStore((s) => s.commandPaletteOpen);
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!open);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const normalized = query.trim().toLowerCase();

  const matchedRoutes = useMemo(() => {
    if (!normalized) return ROUTE_COMMANDS.slice(0, 8);
    return ROUTE_COMMANDS.filter(
      (r) =>
        r.label.toLowerCase().includes(normalized) ||
        r.keywords.toLowerCase().includes(normalized),
    );
  }, [normalized]);

  const matchedClubs = useMemo(() => {
    if (!normalized) return clubs.slice(0, 5);
    return clubs
      .filter(
        (c) =>
          c.short_name.toLowerCase().includes(normalized) ||
          c.tla.toLowerCase().includes(normalized),
      )
      .slice(0, 6);
  }, [clubs, normalized]);

  const matchedFixtures = useMemo(() => {
    if (!normalized) return fixtures.slice(0, 4);
    return fixtures
      .filter(
        (fx) =>
          fx.home_short.toLowerCase().includes(normalized) ||
          fx.away_short.toLowerCase().includes(normalized) ||
          `mw ${fx.matchweek}`.includes(normalized),
      )
      .slice(0, 6);
  }, [fixtures, normalized]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#080D16]/80 px-4 pt-[12vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Search"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-[#253650] bg-[#0F1A2B] shadow-[0_28px_80px_rgba(3,7,15,0.85)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#253650]">
          <Search className="w-4 h-4 text-[#C6FF38] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search pages, Premier League clubs, or fixtures..."
            className="flex-1 bg-transparent text-sm text-[#F4F7FA] placeholder-[#94A3B8] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close search"
            className="w-7 h-7 rounded-md bg-[#15243A] text-[#94A3B8] hover:text-[#F4F7FA] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 flex flex-col gap-4">
          {matchedRoutes.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-mono uppercase tracking-wider text-[#94A3B8]">
                Workspaces
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1">
                {matchedRoutes.map((route) => {
                  const Icon = route.icon;
                  return (
                    <button
                      key={route.path}
                      type="button"
                      onClick={() => {
                        navigate(route.path);
                        setOpen(false);
                      }}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs font-medium text-[#F4F7FA] hover:bg-[#15243A] transition-colors"
                    >
                      <Icon className="w-3.5 h-3.5 text-[#00D9FF] shrink-0" />
                      <span>{route.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {matchedClubs.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-mono uppercase tracking-wider text-[#94A3B8]">
                Clubs (Set Focus &amp; Open Tactical Lab)
              </div>
              <div className="flex flex-wrap gap-1.5 px-1">
                {matchedClubs.map((club) => (
                  <button
                    key={club.team_id}
                    type="button"
                    onClick={() => {
                      setSelectedTeamId(club.team_id);
                      navigate('/clubs');
                      setOpen(false);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#15243A] border border-[#253650] hover:border-[#C6FF38] text-xs font-medium text-[#F4F7FA] transition-colors"
                  >
                    <span className="font-mono text-[#C6FF38] mr-1.5">{club.tla}</span>
                    {club.short_name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedFixtures.length > 0 && (
            <div>
              <div className="px-2 pb-1.5 text-[11px] font-mono uppercase tracking-wider text-[#94A3B8]">
                Fixtures (Launch Match Center)
              </div>
              <div className="flex flex-col gap-1">
                {matchedFixtures.map((fx) => (
                  <button
                    key={fx.id}
                    type="button"
                    onClick={() => {
                      setSelectedFixtureId(fx.id);
                      navigate(`/match-center/${fx.id}`);
                      setOpen(false);
                    }}
                    className="flex items-center justify-between px-3 py-2 rounded-lg text-xs text-[#F4F7FA] hover:bg-[#15243A] transition-colors tabular-nums"
                  >
                    <span className="font-medium">
                      {fx.home_short} vs {fx.away_short}
                    </span>
                    <span className="font-mono text-[#94A3B8]">
                      MW {fx.matchweek} · {fx.status}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matchedRoutes.length === 0 && matchedClubs.length === 0 && matchedFixtures.length === 0 && (
            <div className="py-8 text-center text-xs text-[#94A3B8]">
              No matching pages, clubs, or fixtures found for &ldquo;{query}&rdquo;.
            </div>
          )}
        </div>

        <div className="px-4 py-2 border-t border-[#253650] bg-[#080D16] flex items-center justify-between text-[11px] font-mono text-[#94A3B8]">
          <span>Esc to close</span>
          <span>Ctrl/Cmd + K</span>
        </div>
      </div>
    </div>
  );
};
