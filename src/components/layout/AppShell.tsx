import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  BarChart2,
  BookOpen,
  Bot,
  CalendarDays,
  ChevronRight,
  Compass,
  Dices,
  History,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldHalf,
  Users,
  X,
} from 'lucide-react';
import { api } from '../../lib/api';
import { useAppPreferences } from '../../lib/quality';
import { useAppStore } from '../../stores/useAppStore';
import {
  ClubKitBadge,
  ClubTlaBadge,
  SoccerBallEmblem,
  getClubUiTheme,
} from '../common/FootballMotifs';
import { CommandPalette } from './CommandPalette';

const NAV_ITEMS = [
  { to: '/', label: 'Command Center', icon: LayoutDashboard },
  { to: '/match-center', label: 'Match Center', icon: Compass },
  { to: '/predictions', label: 'Prediction Engine', icon: CalendarDays },
  { to: '/tactical-lab', label: 'Tactical Lab', icon: ShieldHalf },
  { to: '/simulation', label: '3D Match Arena', icon: Activity },
  { to: '/clubs', label: 'Club Intelligence', icon: BarChart2 },
  { to: '/players', label: 'Player Analytics', icon: Users },
  { to: '/season-simulator', label: 'Season Simulator', icon: Dices },
  { to: '/historical', label: 'Historical Analysis', icon: History },
  { to: '/analyst', label: 'AI Football Analyst', icon: Bot },
  { to: '/model-performance', label: 'Model Performance', icon: BookOpen },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const FALLBACK_CLUBS = [
  { team_id: 'arsenal', short_name: 'Arsenal' },
  { team_id: 'man-city', short_name: 'Man City' },
  { team_id: 'liverpool', short_name: 'Liverpool' },
  { team_id: 'brighton', short_name: 'Brighton' },
  { team_id: 'chelsea', short_name: 'Chelsea' },
  { team_id: 'everton', short_name: 'Everton' },
  { team_id: 'bournemouth', short_name: 'Bournemouth' },
  { team_id: 'brentford', short_name: 'Brentford' },
  { team_id: 'leeds', short_name: 'Leeds' },
  { team_id: 'aston-villa', short_name: 'Aston Villa' },
  { team_id: 'tottenham', short_name: 'Tottenham' },
  { team_id: 'newcastle', short_name: 'Newcastle' },
  { team_id: 'hull-city', short_name: 'Hull City' },
  { team_id: 'ipswich', short_name: 'Ipswich' },
  { team_id: 'fulham', short_name: 'Fulham' },
  { team_id: 'nottm-forest', short_name: 'Nottm Forest' },
  { team_id: 'coventry', short_name: 'Coventry' },
  { team_id: 'man-united', short_name: 'Man United' },
  { team_id: 'sunderland', short_name: 'Sunderland' },
  { team_id: 'crystal-palace', short_name: 'Crystal Palace' },
];

const MOBILE_PRIMARY_NAV = [
  NAV_ITEMS[0],
  NAV_ITEMS[1],
  NAV_ITEMS[2],
  NAV_ITEMS[3],
  NAV_ITEMS[7],
];

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Command Center',
  '/match-center': 'Match Center',
  '/predictions': 'Prediction Engine',
  '/fixtures': 'Prediction Engine',
  '/tactical-lab': 'Tactical Lab',
  '/simulation': '3D Match Simulation Arena',
  '/match-flow': '3D Match Simulation Arena',
  '/clubs': 'Club Intelligence',
  '/intelligence': 'Club Intelligence',
  '/manager-dna': 'Manager DNA',
  '/manager-clash': 'Manager vs Manager',
  '/what-if': 'What-If Lab',
  '/players': 'Player Analytics',
  '/season-simulator': 'Season Simulator',
  '/historical': 'Historical Analysis',
  '/analyst': 'AI Football Analyst',
  '/model-performance': 'Model Performance',
  '/methodology': 'Model Performance',
  '/settings': 'Settings',
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { use3D, selectedTeamId, setSelectedTeamId } = useAppPreferences();
  const sidebarCollapsed = useAppStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useAppStore((s) => s.toggleSidebar);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);

  const navigate = useNavigate();
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const standingsQuery = useQuery({ queryKey: ['standings'], queryFn: api.getStandings });
  const statusQuery = useQuery({ queryKey: ['data-status'], queryFn: api.getDataStatus });
  const fixturesQuery = useQuery({
    queryKey: ['fixtures', 'command-palette-sample'],
    queryFn: () => api.getFixtures({ limit: 30 }),
  });

  const clubOptions = useMemo(() => {
    const rows = standingsQuery.data?.standings;
    if (rows && rows.length > 0) {
      return rows.map((r) => ({
        team_id: r.team_id,
        short_name: r.short_name,
        tla: r.tla,
        primary_color: r.primary_color,
        secondary_color: r.secondary_color,
      }));
    }
    return FALLBACK_CLUBS.map((c) => ({
      ...c,
      tla: c.short_name.slice(0, 3).toUpperCase(),
      primary_color: '#C6FF38',
      secondary_color: '#F4F7FA',
    }));
  }, [standingsQuery.data?.standings]);

  const activeFocusClub = useMemo(
    () => clubOptions.find((c) => c.team_id === selectedTeamId) || clubOptions[0],
    [clubOptions, selectedTeamId],
  );

  const clubTheme = useMemo(
    () =>
      getClubUiTheme(
        activeFocusClub?.team_id,
        activeFocusClub?.primary_color || '#C6FF38',
        activeFocusClub?.secondary_color || '#F4F7FA',
      ),
    [activeFocusClub],
  );

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > window.innerHeight * 0.14);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const isNavItemActive = (to: string) => {
    if (to === '/') return location.pathname === '/';
    if (to === '/predictions') {
      return location.pathname.startsWith('/predictions') || location.pathname.startsWith('/fixtures');
    }
    if (to === '/clubs') {
      return (
        location.pathname.startsWith('/clubs') ||
        location.pathname.startsWith('/intelligence') ||
        location.pathname.startsWith('/manager-dna') ||
        location.pathname.startsWith('/manager-clash')
      );
    }
    if (to === '/simulation') {
      return location.pathname.startsWith('/simulation') || location.pathname.startsWith('/match-flow');
    }
    if (to === '/model-performance') {
      return location.pathname.startsWith('/model-performance') || location.pathname.startsWith('/methodology');
    }
    return location.pathname.startsWith(to);
  };

  const baseSegment = '/' + (location.pathname.split('/')[1] || '');
  const breadcrumbLabel = ROUTE_TITLES[baseSegment] || 'Command Center';
  const isDemo = statusQuery.data?.is_demo;

  return (
    <div className="min-h-screen bg-[#080D16] text-[#F4F7FA] flex flex-col lg:flex-row">
      <CommandPalette clubs={clubOptions} fixtures={fixturesQuery.data?.items || []} />

      {/* Desktop Midnight Stadium Left Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col lg:shrink-0 border-r border-[#253650] bg-[#0F1A2B] sticky top-0 h-screen transition-[width] duration-200 ${
          sidebarCollapsed ? 'lg:w-[74px]' : 'lg:w-64'
        }`}
        aria-label="Primary navigation"
      >
        {/* PITCH//IQ Header */}
        <div className="px-4 py-4 border-b border-[#253650] flex items-center justify-between gap-2">
          <NavLink to="/" className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#15243A] border border-[#C6FF38]/40 flex items-center justify-center shrink-0">
              <SoccerBallEmblem size={18} />
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <div className="font-display text-lg font-extrabold tracking-tight text-[#F4F7FA] leading-none">
                  PITCH<span className="text-[#C6FF38]">//</span>IQ
                </div>
                <p className="text-[11px] font-mono text-[#94A3B8] mt-0.5 truncate">
                  Football. Decoded.
                </p>
              </div>
            )}
          </NavLink>
          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={sidebarCollapsed ? 'Expand navigation sidebar' : 'Collapse navigation sidebar'}
            className="w-7 h-7 rounded-md bg-[#15243A] border border-[#253650] text-[#94A3B8] hover:text-[#F4F7FA] hover:border-[#C6FF38]/50 flex items-center justify-center shrink-0"
          >
            {sidebarCollapsed ? <PanelLeftOpen className="w-3.5 h-3.5" /> : <PanelLeftClose className="w-3.5 h-3.5" />}
          </button>
        </div>

        {/* Team-Scoped Focus Club Badge */}
        {activeFocusClub && !sidebarCollapsed && (
          <div
            className="mx-3 mt-3 rounded-xl border p-2.5 flex items-center gap-2.5 transition-colors duration-300"
            style={{
              background: `linear-gradient(135deg, ${clubTheme.glowSoft} 0%, rgba(15,26,43,0.96) 100%)`,
              borderColor: `${clubTheme.accent}44`,
            }}
          >
            <ClubKitBadge
              teamId={activeFocusClub.team_id}
              primaryColor={activeFocusClub.primary_color}
              secondaryColor={activeFocusClub.secondary_color}
              tla={activeFocusClub.tla}
              size="sm"
            />
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-[#F4F7FA] truncate">
                {activeFocusClub.short_name}
              </div>
              <div className="text-[10px] font-mono truncate" style={{ color: clubTheme.accent }}>
                {clubTheme.meta?.stadium || 'Focus Club'}
              </div>
            </div>
          </div>
        )}

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 flex flex-col gap-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isNavItemActive(item.to);
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                title={sidebarCollapsed ? item.label : undefined}
                className={`relative flex items-center ${
                  sidebarCollapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
                } py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'text-[#080D16] font-semibold' : 'text-[#94A3B8] hover:text-[#F4F7FA] hover:bg-[#15243A]/75'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="desktop-nav-active"
                    transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    className="absolute inset-0 rounded-lg bg-[#C6FF38] -z-0"
                  />
                )}
                <Icon className="w-4 h-4 shrink-0 relative z-10" />
                {!sidebarCollapsed && <span className="relative z-10">{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        {/* Footer Hardware & Data Summary */}
        {!sidebarCollapsed && (
          <div className="px-4 py-3 border-t border-[#253650] text-[11px] text-[#94A3B8]">
            <div className="flex items-center justify-between gap-2 font-mono">
              <span>{use3D ? '3D WebGL Ready' : '2D Vector Mode'}</span>
              <span className={isDemo ? 'text-[#F59E0B]' : 'text-[#00D9FF]'}>
                {isDemo ? 'Demo' : 'ESPN Feed'}
              </span>
            </div>
            <div className="mt-1 text-[10px] text-[#94A3B8]/80">
              2026–27 Premier League Engine
            </div>
          </div>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Breadcrumb, Search & Focus Club Header */}
        <header
          className={`sticky top-0 z-40 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 transition-all duration-200 border-b ${
            scrolled
              ? 'bg-[#080D16]/95 border-[#253650] shadow-lg'
              : 'bg-[#080D16]/90 border-[#253650]/70'
          }`}
        >
          {/* Left: Mobile drawer trigger + Dynamic Breadcrumbs */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#15243A] border border-[#253650] text-[#F4F7FA] hover:border-[#C6FF38] shrink-0"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <NavLink
              to="/"
              className="lg:hidden font-display text-base font-extrabold tracking-tight text-[#F4F7FA] whitespace-nowrap shrink-0"
            >
              PITCH<span className="text-[#C6FF38]">//</span>IQ
            </NavLink>
            <nav aria-label="Breadcrumb" className="hidden lg:flex items-center gap-2 text-xs text-[#94A3B8] min-w-0">
              <NavLink to="/" className="font-mono font-semibold text-[#F4F7FA] hover:text-[#C6FF38]">
                PITCH//IQ
              </NavLink>
              <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]/60 shrink-0" />
              <span className="font-medium text-[#00D9FF] truncate">{breadcrumbLabel}</span>
            </nav>
          </div>

          {/* Center/Right: Global Cmd+K Search Trigger + Focus Club Selector + Quick Studio Actions */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0F1A2B] hover:bg-[#15243A] border border-[#253650] text-xs text-[#94A3B8] hover:text-[#F4F7FA] transition-colors min-h-[36px]"
              aria-label="Open global search"
            >
              <Search className="w-3.5 h-3.5 text-[#00D9FF]" />
              <span className="hidden sm:inline">Search clubs, fixtures...</span>
              <kbd className="hidden md:inline-block px-1.5 py-0.5 rounded bg-[#080D16] border border-[#253650] font-mono text-[10px] text-[#94A3B8]">
                ⌘K
              </kbd>
            </button>

            <div className="hidden md:flex items-center gap-2">
              {activeFocusClub && (
                <ClubTlaBadge
                  teamId={activeFocusClub.team_id}
                  tla={activeFocusClub.tla}
                  primaryColor={activeFocusClub.primary_color}
                  secondaryColor={activeFocusClub.secondary_color}
                  size="sm"
                />
              )}
              <label htmlFor="global-club-select" className="sr-only">
                Focus Club
              </label>
              <select
                id="global-club-select"
                value={selectedTeamId}
                onChange={(e) => setSelectedTeamId(e.target.value)}
                className="rounded-lg bg-[#0F1A2B] border border-[#253650] px-2.5 py-1.5 text-xs text-[#F4F7FA] min-h-[36px]"
              >
                {clubOptions.map((c) => (
                  <option key={c.team_id} value={c.team_id}>
                    {c.short_name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => navigate('/tactical-lab')}
              className="inline-flex items-center px-3 py-1.5 rounded-lg bg-[#C6FF38] hover:opacity-90 text-xs font-bold text-[#080D16] whitespace-nowrap shrink-0 min-h-[36px] transition-opacity"
            >
              Tactical Lab
            </button>
          </div>
        </header>

        {/* Accessible Mobile Drawer Panel */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="lg:hidden border-b border-[#253650] bg-[#0F1A2B] overflow-hidden"
            >
              <div className="p-3 pb-2 border-b border-[#253650] flex items-center gap-2.5">
                {activeFocusClub && (
                  <ClubTlaBadge
                    teamId={activeFocusClub.team_id}
                    tla={activeFocusClub.tla}
                    primaryColor={activeFocusClub.primary_color}
                    secondaryColor={activeFocusClub.secondary_color}
                    size="sm"
                  />
                )}
                <label htmlFor="mobile-club-select" className="text-xs text-[#94A3B8] whitespace-nowrap">
                  Focus Club
                </label>
                <select
                  id="mobile-club-select"
                  value={selectedTeamId}
                  onChange={(e) => setSelectedTeamId(e.target.value)}
                  className="flex-1 rounded-lg bg-[#080D16] border border-[#253650] px-2.5 py-1.5 text-xs text-[#F4F7FA] min-h-[38px]"
                >
                  {clubOptions.map((c) => (
                    <option key={c.team_id} value={c.team_id}>
                      {c.short_name}
                    </option>
                  ))}
                </select>
              </div>
              <nav className="p-3 grid grid-cols-2 sm:grid-cols-3 gap-1.5" aria-label="Mobile full navigation">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = isNavItemActive(item.to);
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMobileMenuOpen(false)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium min-h-[40px] ${
                        active
                          ? 'bg-[#C6FF38] text-[#080D16] font-bold'
                          : 'text-[#94A3B8] hover:text-[#F4F7FA] hover:bg-[#15243A]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Viewport */}
        <main className="flex-1 w-full max-w-[1460px] mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-6 pb-20 lg:pb-10">
          {children}
        </main>

        {/* Quiet Attribution Footer */}
        <footer className="hidden lg:flex items-center justify-between border-t border-[#253650] px-8 py-4 text-xs text-[#94A3B8]">
          <span>
            PITCH//IQ · Independent English Premier League analytics &amp; simulation workbench (not affiliated with the Premier League or any club)
          </span>
          <span>
            Live scores via ESPN / football-data.org · Probabilistic outputs &amp; conceptual tactical labs clearly distinguished
          </span>
        </footer>
      </div>

      {/* Compact Mobile Bottom Nav (<10% height, zero bloat) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#0F1A2B]/95 border-t border-[#253650] flex items-center justify-around h-14 px-1"
        aria-label="Mobile quick navigation"
      >
        {MOBILE_PRIMARY_NAV.map((item) => {
          const Icon = item.icon;
          const active = isNavItemActive(item.to);
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={`relative flex flex-col items-center justify-center gap-0.5 px-2 py-1 text-[10px] font-medium min-w-[56px] min-h-[44px] ${
                active ? 'text-[#C6FF38]' : 'text-[#94A3B8]'
              }`}
            >
              {active && (
                <span className="absolute top-0 inset-x-3 h-0.5 rounded-full bg-[#C6FF38]" />
              )}
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-[64px]">{item.label.split(' ')[0]}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
};
