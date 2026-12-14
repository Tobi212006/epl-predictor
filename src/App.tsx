import React from 'react';
import { BrowserRouter, HashRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AppPreferencesProvider } from './lib/quality';
import { AppShell } from './components/layout/AppShell';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { ToastProvider } from './components/common/ToastProvider';
import { OverviewPage } from './pages/OverviewPage';
import { FixturesPage } from './pages/FixturesPage';
import { MatchCenterPage } from './pages/MatchCenterPage';
import { TacticalLabPage } from './pages/TacticalLabPage';
import { ManagerDNAPage } from './pages/ManagerDNAPage';
import { ManagerClashPage } from './pages/ManagerClashPage';
import { MatchFlowPage } from './pages/MatchFlowPage';
import { WhatIfLabPage } from './pages/WhatIfLabPage';
import { MethodologyPage } from './pages/MethodologyPage';
import { IntelligencePage } from './pages/IntelligencePage';
import { PlayersPage } from './pages/PlayersPage';
import { SeasonSimulatorPage } from './pages/SeasonSimulatorPage';
import { HistoricalAnalysisPage } from './pages/HistoricalAnalysisPage';
import { AnalystPage } from './pages/AnalystPage';
import { SettingsPage } from './pages/SettingsPage';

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
