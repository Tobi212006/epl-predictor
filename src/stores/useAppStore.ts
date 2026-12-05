import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type GraphicsQualityPreset =
  | 'ultra'
  | 'high'
  | 'balanced'
  | 'low'
  | 'reduced_motion';

export interface SavedTacticalSetup {
  id: string;
  name: string;
  teamId: string;
  formation: string;
  phase: string;
  sliders: {
    lineHeight: number;
    pressingIntensity: number;
    width: number;
    passingDirectness: number;
    tempo: number;
    buildupStyle: number;
    transitionSpeed: number;
    attackingWidth: number;
    defensiveCompactness: number;
  };
  players: Array<{ id: string; short_name: string; shirt_number: number; role: string; x: number; y: number }>;
  annotations: Array<{ id: string; type: 'arrow' | 'run' | 'zone'; x1: number; y1: number; x2: number; y2: number; label: string }>;
  updatedAt: string;
}

interface AppStoreState {
  graphicsQuality: GraphicsQualityPreset;
  setGraphicsQuality: (preset: GraphicsQualityPreset) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  toggleSidebar: () => void;
  commandPaletteOpen: boolean;
  setCommandPaletteOpen: (open: boolean) => void;
  favoriteClubIds: string[];
  toggleFavoriteClub: (teamId: string) => void;
  savedTacticalSetups: SavedTacticalSetup[];
  saveTacticalSetup: (setup: SavedTacticalSetup) => void;
  deleteTacticalSetup: (id: string) => void;
  simulationSeed: number;
  setSimulationSeed: (seed: number) => void;
}

function getDefaultQuality(): GraphicsQualityPreset {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    return 'reduced_motion';
  }
  return 'high';
}

export const useAppStore = create<AppStoreState>()(
  persist(
    (set) => ({
      graphicsQuality: getDefaultQuality(),
      setGraphicsQuality: (graphicsQuality) => set({ graphicsQuality }),
      sidebarCollapsed: false,
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),
      toggleSidebar: () => set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      commandPaletteOpen: false,
      setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
      favoriteClubIds: ['arsenal', 'liverpool'],
      toggleFavoriteClub: (teamId) =>
        set((s) => ({
          favoriteClubIds: s.favoriteClubIds.includes(teamId)
            ? s.favoriteClubIds.filter((id) => id !== teamId)
            : [...s.favoriteClubIds, teamId],
        })),
      savedTacticalSetups: [],
      saveTacticalSetup: (setup) =>
        set((s) => ({
          savedTacticalSetups: [setup, ...s.savedTacticalSetups.filter((x) => x.id !== setup.id)].slice(0, 12),
        })),
      deleteTacticalSetup: (id) =>
        set((s) => ({
          savedTacticalSetups: s.savedTacticalSetups.filter((x) => x.id !== id),
        })),
      simulationSeed: 202627,
      setSimulationSeed: (simulationSeed) => set({ simulationSeed }),
    }),
    {
      name: 'pitchiq-app-store-v1',
      partialize: (state) => ({
        graphicsQuality: state.graphicsQuality,
        sidebarCollapsed: state.sidebarCollapsed,
        favoriteClubIds: state.favoriteClubIds,
        savedTacticalSetups: state.savedTacticalSetups,
        simulationSeed: state.simulationSeed,
      }),
    },
  ),
);
