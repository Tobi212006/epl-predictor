import React, { lazy, Suspense } from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AppPreferencesProvider } from './lib/quality';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ToastProvider } from './components/common/ToastProvider';
// Route-level lazy loading keeps specialist workspaces out of the initial bundle.
const OverviewPage = lazy(() => import('./pages/OverviewPage').then((m) => ({ default: m.OverviewPage })));
const FixturesPage = lazy(() => import('./pages/FixturesPage').then((m) => ({ default: m.FixturesPage })));
const MatchCenterPage = lazy(() => import('./pages/MatchCenterPage').then((m) => ({ default: m.MatchCenterPage })));
const TacticalLabPage = lazy(() => import('./pages/TacticalLabPage').then((m) => ({ default: m.TacticalLabPage })));
const ManagerDNAPage = lazy(() => import('./pages/ManagerDNAPage').then((m) => ({ default: m.ManagerDNAPage })));
const ManagerClashPage = lazy(() => import('./pages/ManagerClashPage').then((m) => ({ default: m.ManagerClashPage })));
const MatchFlowPage = lazy(() => import('./pages/MatchFlowPage').then((m) => ({ default: m.MatchFlowPage })));
const WhatIfLabPage = lazy(() => import('./pages/WhatIfLabPage').then((m) => ({ default: m.WhatIfLabPage })));
const MethodologyPage = lazy(() => import('./pages/MethodologyPage').then((m) => ({ default: m.MethodologyPage })));
const IntelligencePage = lazy(() => import('./pages/IntelligencePage').then((m) => ({ default: m.IntelligencePage })));
const PlayersPage = lazy(() => import('./pages/PlayersPage').then((m) => ({ default: m.PlayersPage })));
const SeasonSimulatorPage = lazy(() => import('./pages/SeasonSimulatorPage').then((m) => ({ default: m.SeasonSimulatorPage })));
const HistoricalAnalysisPage = lazy(() => import('./pages/HistoricalAnalysisPage').then((m) => ({ default: m.HistoricalAnalysisPage })));
const AnalystPage = lazy(() => import('./pages/AnalystPage').then((m) => ({ default: m.AnalystPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

const AnimatedRoutes: React.FC = () => {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={location.pathname}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      >
        <Suspense fallback={<div className="min-h-[40vh] flex items-center justify-center" role="status" aria-live="polite"><span className="font-mono text-xs tracking-[0.16em] text-[#94A3B8]">LOADING WORKSPACE…</span></div>}>
        <Routes location={location}>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/match-center" element={<MatchCenterPage />} />
          <Route path="/match-center/:fixtureId" element={<MatchCenterPage />} />
          <Route path="/predictions" element={<FixturesPage />} />
          <Route path="/fixtures" element={<FixturesPage />} />
          <Route path="/tactical-lab" element={<TacticalLabPage />} />
          <Route path="/simulation" element={<MatchFlowPage />} />
          <Route path="/match-flow" element={<MatchFlowPage />} />
          <Route path="/clubs" element={<IntelligencePage />} />
          <Route path="/intelligence" element={<IntelligencePage />} />
          <Route path="/manager-dna" element={<ManagerDNAPage />} />
          <Route path="/manager-clash" element={<ManagerClashPage />} />
          <Route path="/what-if" element={<WhatIfLabPage />} />
          <Route path="/players" element={<PlayersPage />} />
          <Route path="/season-simulator" element={<SeasonSimulatorPage />} />
          <Route path="/historical" element={<HistoricalAnalysisPage />} />
          <Route path="/analyst" element={<AnalystPage />} />
          <Route path="/model-performance" element={<MethodologyPage />} />
          <Route path="/methodology" element={<MethodologyPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </motion.div>
    </AnimatePresence>
  );
};

export default function App() {
  const Router = import.meta.env.VITE_API_BASE_URL ? HashRouter : BrowserRouter;
  return (
    <QueryClientProvider client={queryClient}>
      <AppPreferencesProvider>
        <MotionConfig reducedMotion="user">
          <ToastProvider>
            <Router>
              <AppShell>
                <ErrorBoundary>
                  <AnimatedRoutes />
                </ErrorBoundary>
              </AppShell>
            </Router>
          </ToastProvider>
        </MotionConfig>
      </AppPreferencesProvider>
    </QueryClientProvider>
  );
}
