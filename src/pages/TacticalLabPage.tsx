import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Copy,
  Download,
  Eraser,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sliders,
  Undo2,
  Upload,
} from 'lucide-react';
import { api } from '../lib/api';
import { useAppPreferences } from '../lib/quality';
import { TacticalSetupExportSchema, type TacticalSetupExport } from '../schemas/domain';
import type { PlayerNode, TacticalPhase, TacticalSnapshot } from '../types/tactical';
import { DataFreshnessStrip, EmptyState, LoadingSkeleton } from '../components/common/DataFreshnessStrip';
import {
  ClubKitBadge,
  ClubTlaBadge,
  getClubConfig,
  resolveVisibleUiAccent,
} from '../components/common/FootballMotifs';
import { useToast } from '../components/common/ToastProvider';
import { TacticalTheatreStage, PHASE_LABELS } from '../components/pitch/TacticalTheatreStage';
import { TacticalHeatmap } from '../components/pitch/TacticalHeatmap';

const PITCH_MOWING_BANDS = Array.from({ length: 10 }, (_, idx) => idx);

type FormationPresetKey = 'default' | '4-3-3' | '4-2-3-1' | '3-5-2' | '3-4-2-1' | '4-4-2';

const FORMATION_TEMPLATES: Record<Exclude<FormationPresetKey, 'default'>, Array<[number, number, string]>> = {
  '4-3-3': [
    [7, 50, 'GK'],
    [25, 16, 'LB'],
    [22, 37, 'LCB'],
    [22, 63, 'RCB'],
    [25, 84, 'RB'],
    [41, 50, 'DM'],
    [52, 31, 'LCM'],
    [52, 69, 'RCM'],
    [70, 18, 'LW'],
    [77, 50, 'ST'],
    [70, 82, 'RW'],
  ],
  '4-2-3-1': [
    [7, 50, 'GK'],
    [26, 15, 'LB'],
    [21, 38, 'LCB'],
    [21, 62, 'RCB'],
    [26, 85, 'RB'],
    [40, 38, 'LDM'],
    [40, 62, 'RDM'],
    [60, 20, 'LAM'],
    [62, 50, 'CAM'],
    [60, 80, 'RAM'],
    [79, 50, 'ST'],
  ],
  '3-5-2': [
    [7, 50, 'GK'],
    [22, 26, 'LCB'],
    [20, 50, 'CCB'],
    [22, 74, 'RCB'],
    [47, 13, 'LWB'],
    [42, 38, 'LCM'],
    [38, 50, 'DM'],
    [42, 62, 'RCM'],
    [47, 87, 'RWB'],
    [74, 38, 'LS'],
    [74, 62, 'RS'],
  ],
  '3-4-2-1': [
    [7, 50, 'GK'],
    [23, 25, 'LCB'],
    [21, 50, 'CCB'],
    [23, 75, 'RCB'],
    [48, 12, 'LWB'],
    [43, 39, 'LCM'],
    [43, 61, 'RCM'],
    [48, 88, 'RWB'],
    [66, 33, 'L10'],
    [66, 67, 'R10'],
    [80, 50, 'ST'],
  ],
  '4-4-2': [
    [7, 50, 'GK'],
    [24, 16, 'LB'],
    [21, 38, 'LCB'],
    [21, 62, 'RCB'],
    [24, 84, 'RB'],
    [49, 17, 'LM'],
    [45, 40, 'LCM'],
    [45, 60, 'RCM'],
    [49, 83, 'RM'],
    [75, 38, 'LS'],
    [75, 62, 'RS'],
  ],
};

interface TacticalSlidersState {
  lineHeight: number;
  pressingIntensity: number;
  width: number;
  passingDirectness: number;
  tempo: number;
  buildupStyle: number;
  transitionSpeed: number;
  attackingWidth: number;
  defensiveCompactness: number;
}

const DEFAULT_SLIDERS: TacticalSlidersState = {
  lineHeight: 55,
  pressingIntensity: 62,
  width: 58,
  passingDirectness: 48,
  tempo: 60,
  buildupStyle: 52,
  transitionSpeed: 64,
  attackingWidth: 62,
  defensiveCompactness: 58,
};

type DrawTool = 'none' | 'arrow' | 'run' | 'zone';

interface CustomAnnotation {
  id: string;
  type: 'arrow' | 'run' | 'zone';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label: string;
}

const SLIDER_METADATA: Array<{ key: keyof TacticalSlidersState; label: string; low: string; high: string }> = [
  { key: 'lineHeight', label: 'Defensive Line Height', low: 'Deep Block', high: 'High Line' },
  { key: 'pressingIntensity', label: 'Pressing Intensity', low: 'Passive', high: 'Gegenpress' },
  { key: 'width', label: 'Structural Width', low: 'Narrow', high: 'Wide' },
  { key: 'passingDirectness', label: 'Passing Directness', low: 'Short Control', high: 'Vertical' },
  { key: 'tempo', label: 'Match Tempo', low: 'Measured', high: 'High Tempo' },
  { key: 'buildupStyle', label: 'Buildup Origin', low: 'Patient Back', high: 'Long Direct' },
  { key: 'transitionSpeed', label: 'Transition Speed', low: 'Rest Reset', high: 'Rapid Counter' },
  { key: 'attackingWidth', label: 'Attacking Width', low: 'Half-Space Pin', high: 'Touchline Stretch' },
  { key: 'defensiveCompactness', label: 'Defensive Compactness', low: 'Stretched', high: 'Locked Core' },
];

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function applyTacticalControls(
  basePlayers: PlayerNode[],
  formationPreset: FormationPresetKey,
  sliders: TacticalSlidersState,
): PlayerNode[] {
  const heightShift = (sliders.lineHeight - 55) * 0.24;
  const pressPush = (sliders.pressingIntensity - 62) * 0.14;
  const widthScale = 1 + (sliders.width - 58) * 0.0045;
  const attWidthShift = (sliders.attackingWidth - 62) * 0.004;
  const compactnessFactor = 1 - (sliders.defensiveCompactness - 58) * 0.0045;
  const directStretch = 1 + (sliders.passingDirectness - 48) * 0.0035;

  const template = formationPreset !== 'default' ? FORMATION_TEMPLATES[formationPreset] : null;

  const shifted = basePlayers.map((p, idx) => {
    if (idx === 0 || p.role === 'GK') {
      return { ...p, x: clamp(p.x + heightShift * 0.12, 4, 15) };
    }
    const baseX = template ? template[idx]?.[0] ?? p.x : p.x;
    const baseY = template ? template[idx]?.[1] ?? p.y : p.y;
    const roleLabel = template ? template[idx]?.[2] ?? p.role : p.role;

    const isFront = baseX > 56;
    const relX = baseX - 50;
    const newX = clamp(
      50 + relX * compactnessFactor * directStretch + heightShift + (isFront ? pressPush : 0),
      12,
      93,
    );
    const wScale = isFront ? widthScale + attWidthShift : widthScale;
    const newY = clamp(50 + (baseY - 50) * wScale, 6, 94);

    return {
      ...p,
      role: roleLabel,
      x: Number(newX.toFixed(1)),
      y: Number(newY.toFixed(1)),
    };
  });
  return shifted;
}

function computeShapeMetrics(players: PlayerNode[]) {
  const outfield = players.slice(1);
  if (outfield.length === 0) return { avgLineX: 0, depthSpan: 0, widthSpan: 0 };
  const xs = outfield.map((p) => p.x);
  const ys = outfield.map((p) => p.y);
  const avgLineX = xs.reduce((a, b) => a + b, 0) / xs.length;
  return {
    avgLineX: Number(avgLineX.toFixed(1)),
    depthSpan: Number((Math.max(...xs) - Math.min(...xs)).toFixed(1)),
    widthSpan: Number((Math.max(...ys) - Math.min(...ys)).toFixed(1)),
  };
}

const RealisticPitchBackgroundOverlay: React.FC = () => (
  <div
    className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl"
    aria-hidden="true"
  >
    <div
      className="absolute inset-0 opacity-35"
      style={{
        background:
          'radial-gradient(ellipse 85% 75% at 50% 50%, var(--color-pitch, var(--pitch)) 0%, rgba(8, 13, 22, 0.94) 92%)',
      }}
    />

    <svg
      viewBox="0 0 1200 780"
      preserveAspectRatio="xMidYMid slice"
      className="w-full h-full opacity-30 sm:opacity-35"
    >
      <g>
        {PITCH_MOWING_BANDS.map((band) => (
          <rect
            key={band}
            x={40 + band * 112}
            y={40}
            width={112}
            height={700}
            fill="var(--color-pitch, var(--pitch))"
            fillOpacity={band % 2 === 0 ? 0.42 : 0.24}
          />
        ))}
      </g>

      <g
        fill="none"
        stroke="var(--color-pitch-line, var(--pitch-line))"
        strokeWidth="2.2"
        strokeOpacity="0.65"
      >
        <rect x="40" y="40" width="1120" height="700" rx="6" />
        <line x1="600" y1="40" x2="600" y2="740" />
        <circle cx="600" cy="390" r="95" />
        <circle cx="600" cy="390" r="4" fill="var(--color-pitch-line, var(--pitch-line))" />

        <rect x="40" y="185" width="175" height="410" />
        <rect x="40" y="295" width="60" height="190" />
        <path d="M 215 316 A 95 95 0 0 1 215 464" />
        <circle cx="154" cy="390" r="3.5" fill="var(--color-pitch-line, var(--pitch-line))" />

        <rect x="985" y="185" width="175" height="410" />
        <rect x="1100" y="295" width="60" height="190" />
        <path d="M 985 316 A 95 95 0 0 0 985 464" />
        <circle cx="1046" cy="390" r="3.5" fill="var(--color-pitch-line, var(--pitch-line))" />

        <path d="M 40 60 A 20 20 0 0 0 60 40" />
        <path d="M 1140 40 A 20 20 0 0 0 1160 60" />
        <path d="M 40 720 A 20 20 0 0 1 60 740" />
        <path d="M 1140 740 A 20 20 0 0 1 1160 720" />
      </g>
    </svg>
  </div>
);

export const TacticalLabPage: React.FC = () => {
  const qc = useQueryClient();
  const { pushToast } = useToast();
  const { selectedTeamId, setSelectedTeamId } = useAppPreferences();
  const [phase, setPhase] = useState<TacticalPhase>('in_possession');
  const [phaseLoopPlaying, setPhaseLoopPlaying] = useState(false);

  const [formationPreset, setFormationPreset] = useState<FormationPresetKey>('default');
  const [sliders, setSliders] = useState<TacticalSlidersState>(DEFAULT_SLIDERS);
  const [drawTool, setDrawTool] = useState<DrawTool>('none');
  const [annotations, setAnnotations] = useState<CustomAnnotation[]>([]);
  const [draftShape, setDraftShape] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [importedPlayers, setImportedPlayers] = useState<Array<{ id: string; x: number; y: number; role: string }> | null>(null);

  const drawSvgRef = useRef<SVGSVGElement | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const statusQuery = useQuery({ queryKey: ['data-status'], queryFn: api.getDataStatus });
  const standingsQuery = useQuery({ queryKey: ['standings'], queryFn: api.getStandings });
  const teamQuery = useQuery({
    queryKey: ['team-detail', selectedTeamId],
    queryFn: () => api.getTeamDetail(selectedTeamId),
  });

  const managerId = teamQuery.data?.current_appointment?.manager_id;
  const tacticsQuery = useQuery({
    queryKey: ['manager-tactics', managerId],
    queryFn: () => api.getManagerTactics(managerId!),
    enabled: Boolean(managerId),
  });

  // Auto phase playback loop across the 5 tactical phases
  useEffect(() => {
    if (!phaseLoopPlaying) return;
    const order = PHASE_LABELS.map((p) => p.key);
    const id = setInterval(() => {
      setPhase((cur) => {
        const idx = order.indexOf(cur);
        return order[(idx + 1) % order.length];
      });
    }, 2400);
    return () => clearInterval(id);
  }, [phaseLoopPlaying]);

  // Hydrate shared ?setup=... query state once if valid
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const encoded = sp.get('setup');
      if (!encoded) return;
      const jsonStr = decodeURIComponent(escape(atob(encoded)));
      const parsed = TacticalSetupExportSchema.safeParse(JSON.parse(jsonStr));
      if (parsed.success) {
        const setup = parsed.data;
        if (setup.teamId) setSelectedTeamId(setup.teamId);
        setPhase(setup.phase);
        setSliders(setup.sliders);
        if (setup.formation in FORMATION_TEMPLATES) {
          setFormationPreset(setup.formation as FormationPresetKey);
        }
        setAnnotations(setup.annotations);
        setImportedPlayers(setup.players.map((p) => ({ id: p.id, x: p.x, y: p.y, role: p.role })));
        pushToast({
          variant: 'info',
          title: 'Loaded Shared Tactical Setup',
          description: `${setup.teamId.toUpperCase()} (${setup.formation}) imported from URL.`,
        });
      }
    } catch {
      // Ignore malformed share param safely
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveMutation = useMutation({
    mutationFn: (snap: TacticalSnapshot) =>
      api.saveSnapshot({
        team_id: snap.team_id,
        manager_id: snap.manager_id,
        phase: snap.phase,
        formation_label: snap.formation_label,
        players: snap.players,
        annotations: snap.annotations,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['manager-tactics', managerId] });
      pushToast({
        variant: 'success',
        title: 'Tactical Snapshot Saved',
        description: 'Custom formation coordinates persisted to SQLite.',
      });
    },
    onError: (err: Error) => {
      pushToast({
        variant: 'error',
        title: 'Unable to Save Snapshot',
        description: err.message,
      });
    },
  });

  const teams = standingsQuery.data?.standings || [];
  const tactics = tacticsQuery.data;
  const activeSnap = tactics?.snapshots?.[phase];
  const team = teamQuery.data?.team;
  const clubCfg = getClubConfig(team?.id || selectedTeamId);
  const safeClubAccent = team
    ? resolveVisibleUiAccent(team.id, team.primary_color, team.secondary_color)
    : '#00D9FF';

  const customizedSnapshots = useMemo(() => {
    if (!tactics?.snapshots) return null;
    const out = {} as Record<TacticalPhase, TacticalSnapshot>;
    (Object.keys(tactics.snapshots) as TacticalPhase[]).forEach((ph) => {
      const base = tactics.snapshots[ph];
      let nextPlayers = applyTacticalControls(base.players, formationPreset, sliders);
      if (importedPlayers && ph === phase) {
        nextPlayers = nextPlayers.map((p, idx) => {
          const imp = importedPlayers[idx];
          return imp ? { ...p, x: imp.x, y: imp.y, role: imp.role } : p;
        });
      }
      out[ph] = {
        ...base,
        formation_label:
          formationPreset === 'default' ? base.formation_label : `${formationPreset} Custom`,
        players: nextPlayers,
      };
    });
    return out;
  }, [tactics?.snapshots, formationPreset, sliders, importedPlayers, phase]);

  const effectiveSnap = customizedSnapshots?.[phase] || activeSnap;
  const baselineMetrics = useMemo(
    () => (activeSnap ? computeShapeMetrics(activeSnap.players) : null),
    [activeSnap],
  );
  const customMetrics = useMemo(
    () => (effectiveSnap ? computeShapeMetrics(effectiveSnap.players) : null),
    [effectiveSnap],
  );

  const buildExportPayload = (): TacticalSetupExport | null => {
    if (!effectiveSnap) return null;
    return {
      version: 1,
      teamId: effectiveSnap.team_id,
      formation: effectiveSnap.formation_label,
      phase,
      sliders,
      players: effectiveSnap.players.slice(0, 11).map((p) => ({
        id: p.id,
        short_name: p.short_name,
        shirt_number: p.shirt_number,
        role: p.role,
        x: p.x,
        y: p.y,
      })),
      annotations,
    };
  };

  const handleExportSetupJson = () => {
    const payload = buildExportPayload();
    if (!payload) return;
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${payload.teamId}-${phase}-tactical-setup.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyShareLink = async () => {
    const payload = buildExportPayload();
    if (!payload) return;
    const b64 = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    const url = `${window.location.origin}/tactical-lab?setup=${encodeURIComponent(b64)}`;
    try {
      await navigator.clipboard.writeText(url);
      pushToast({
        variant: 'success',
        title: 'Share Link Copied',
        description: 'Tactical setup URL copied to clipboard.',
      });
    } catch {
      pushToast({
        variant: 'info',
        title: 'Share URL Ready',
        description: url.slice(0, 88) + '...',
      });
    }
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const parsed = TacticalSetupExportSchema.safeParse(JSON.parse(txt));
      if (!parsed.success) {
        pushToast({
          variant: 'error',
          title: 'Invalid Setup File',
          description: parsed.error.issues[0]?.message || 'Schema validation failed.',
        });
        return;
      }
      const d = parsed.data;
      setSelectedTeamId(d.teamId);
      setPhase(d.phase);
      setSliders(d.sliders);
      setAnnotations(d.annotations);
      setImportedPlayers(d.players.map((p) => ({ id: p.id, x: p.x, y: p.y, role: p.role })));
      pushToast({
        variant: 'success',
        title: 'Tactical Setup Imported',
        description: `Applied ${d.formation} setup (${d.annotations.length} annotations).`,
      });
    } catch {
      pushToast({
        variant: 'error',
        title: 'Import Failed',
        description: 'Could not read JSON file.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const toCanvasCoords = (ev: React.PointerEvent<SVGSVGElement>) => {
    const rect = drawSvgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 50, y: 50 };
    const x = clamp(((ev.clientX - rect.left) / rect.width) * 100, 2, 98);
    const y = clamp(((ev.clientY - rect.top) / rect.height) * 100, 2, 98);
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  };

  return (
    <div className="flex flex-col gap-5 sm:gap-6">
      {/* Page Header & Club Selector */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00D9FF]">
            PITCH//IQ Interactive Tactical Workbench
          </div>
          <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#F4F7FA] headline-balance">
            2D &amp; 3D Tactical Lab
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-[#94A3B8] max-w-2xl">
            Customize 11-player shapes with 9 tactical sliders, formation presets, drawable arrows &amp; zones, phase loop playback, and JSON/URL sharing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto w-full sm:w-auto">
          {clubCfg && (
            <ClubTlaBadge
              teamId={clubCfg.id}
              tla={clubCfg.tla}
              primaryColor={clubCfg.primaryColor}
              secondaryColor={clubCfg.secondaryColor}
              size="md"
            />
          )}
          <label htmlFor="tlab-club" className="text-xs text-[#94A3B8] whitespace-nowrap">
            Club
          </label>
          <select
            id="tlab-club"
            value={selectedTeamId}
            onChange={(e) => {
              setSelectedTeamId(e.target.value);
              setImportedPlayers(null);
            }}
            className="flex-1 sm:flex-initial rounded-lg bg-[#0F1A2B] border border-[#253650] px-3 py-2 text-xs text-[#F4F7FA] min-h-[40px]"
          >
            {teams.map((t) => (
              <option key={t.team_id} value={t.team_id}>
                {t.short_name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setPhaseLoopPlaying((p) => !p)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold min-h-[40px] border transition-colors ${
              phaseLoopPlaying
                ? 'bg-[#C6FF38] text-[#080D16] border-[#C6FF38]'
                : 'bg-[#15243A] text-[#F4F7FA] border-[#253650] hover:border-[#C6FF38]'
            }`}
          >
            {phaseLoopPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {phaseLoopPlaying ? 'Stop Loop' : 'Phase Loop'}
          </button>
        </div>
      </div>

      <DataFreshnessStrip
        status={statusQuery.data}
        isLoading={statusQuery.isLoading}
        error={statusQuery.error as Error | null}
      />

      {teamQuery.isLoading || tacticsQuery.isLoading ? (
        <LoadingSkeleton rows={4} height="h-32" />
      ) : teamQuery.isError || tacticsQuery.isError || !tactics || !customizedSnapshots ? (
        <EmptyState
          title="Unable to Load Tactical Profile"
          description={((teamQuery.error || tacticsQuery.error) as Error)?.message || 'Manager tactical profile unavailable.'}
          actionLabel="Retry"
          onAction={() => {
            teamQuery.refetch();
            tacticsQuery.refetch();
          }}
        />
      ) : (
        <>
          <div
            className="relative rounded-2xl border p-3 sm:p-5 overflow-hidden bg-[#080D16]"
            style={{ borderColor: 'color-mix(in srgb, var(--color-pitch-line, var(--pitch-line)) 42%, transparent)' }}
          >
            {/* Realistic 2D Pitch Background Overlay using CSS --pitch & --pitch-line */}
            <RealisticPitchBackgroundOverlay />

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
              {/* Desktop 8/12 cols: Interactive Pitch Theatre + Drawable Sketch Pad */}
              <div className="lg:col-span-8 min-w-0 flex flex-col gap-4">
                <TacticalTheatreStage
                  snapshots={customizedSnapshots}
                  homeColor={safeClubAccent}
                  phase={phase}
                  onPhaseChange={(next) => {
                    setPhase(next);
                    setImportedPlayers(null);
                  }}
                  allowEditor={true}
                  onSaveSnapshot={async (snap) => {
                    await saveMutation.mutateAsync(snap);
                  }}
                  heightClass="h-[340px] sm:h-[460px] lg:h-[520px]"
                />

                {/* Interactive Tactical Drawing Board (Arrows, Player Runs & Press Zones) */}
                <div className="rounded-xl bg-[#0F1A2B]/95 border border-[#253650] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div>
                      <h2 className="font-display text-base font-bold text-[#F4F7FA]">
                        2D Tactical Sketchboard &amp; Vector Overlays
                      </h2>
                      <p className="text-[11px] text-[#94A3B8]">
                        Select a tool and click-drag on the schematic board to draw passes, runs, or pressing zones.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          ['arrow', 'Pass Arrow'],
                          ['run', 'Run Vector'],
                          ['zone', 'Press Zone'],
                        ] as Array<[DrawTool, string]>
                      ).map(([tool, label]) => (
                        <button
                          key={tool}
                          type="button"
                          onClick={() => setDrawTool((cur) => (cur === tool ? 'none' : tool))}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-medium min-h-[34px] border transition-colors ${
                            drawTool === tool
                              ? 'bg-[#C6FF38] text-[#080D16] border-[#C6FF38] font-bold'
                              : 'bg-[#15243A] text-[#94A3B8] border-[#253650] hover:text-[#F4F7FA]'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                      <button
                        type="button"
                        disabled={annotations.length === 0}
                        onClick={() => setAnnotations((a) => a.slice(0, -1))}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#15243A] border border-[#253650] text-xs text-[#94A3B8] hover:text-[#F4F7FA] disabled:opacity-40 min-h-[34px]"
                      >
                        <Undo2 className="w-3.5 h-3.5" />
                        Undo
                      </button>
                      <button
                        type="button"
                        disabled={annotations.length === 0}
                        onClick={() => setAnnotations([])}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#15243A] border border-[#253650] text-xs text-[#EF4444] hover:border-[#EF4444]/60 disabled:opacity-40 min-h-[34px]"
                      >
                        <Eraser className="w-3.5 h-3.5" />
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="relative rounded-xl overflow-hidden border border-[#253650] bg-[#0B2B21]">
                    <svg
                      ref={drawSvgRef}
                      viewBox="0 0 100 64"
                      className={`w-full h-56 sm:h-64 select-none touch-none ${
                        drawTool !== 'none' ? 'cursor-crosshair' : 'cursor-default'
                      }`}
                      onPointerDown={(e) => {
                        if (drawTool === 'none') return;
                        const pt = toCanvasCoords(e);
                        const py = Number(((pt.y / 100) * 100).toFixed(1));
                        setDraftShape({ x1: pt.x, y1: py, x2: pt.x, y2: py });
                      }}
                      onPointerMove={(e) => {
                        if (!draftShape) return;
                        const pt = toCanvasCoords(e);
                        setDraftShape((prev) => (prev ? { ...prev, x2: pt.x, y2: pt.y } : null));
                      }}
                      onPointerUp={() => {
                        if (!draftShape || drawTool === 'none') return;
                        const dist = Math.hypot(draftShape.x2 - draftShape.x1, draftShape.y2 - draftShape.y1);
                        if (dist > 2) {
                          setAnnotations((prev) => [
                            ...prev.slice(-23),
                            {
                              id: `ann-${Date.now()}`,
                              type: drawTool,
                              ...draftShape,
                              label: drawTool.toUpperCase(),
                            },
                          ]);
                        }
                        setDraftShape(null);
                      }}
                    >
                      <defs>
                        <marker id="sketch-arrow-volt" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto">
                          <path d="M 0 1 L 10 5 L 0 9 z" fill="#C6FF38" />
                        </marker>
                        <marker id="sketch-arrow-cyan" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto">
                          <path d="M 0 1 L 10 5 L 0 9 z" fill="#00D9FF" />
                        </marker>
                      </defs>

                      {/* Mini pitch markings */}
                      <g stroke="#8EE5B8" strokeWidth="0.35" strokeOpacity="0.65" fill="none">
                        <rect x="2" y="2" width="96" height="60" />
                        <line x1="50" y1="2" x2="50" y2="62" />
                        <circle cx="50" cy="32" r="8" />
                        <rect x="2" y="17" width="14" height="30" />
                        <rect x="84" y="17" width="14" height="30" />
                      </g>

                      {/* Baseline ghost positions (muted) */}
                      {activeSnap?.players.map((p) => (
                        <circle
                          key={`ghost-${p.id}`}
                          cx={2 + (p.x / 100) * 96}
                          cy={2 + (p.y / 100) * 60}
                          r="1.35"
                          fill="#94A3B8"
                          fillOpacity="0.32"
                        />
                      ))}

                      {/* Customized active positions */}
                      {effectiveSnap?.players.map((p) => (
                        <g
                          key={`custom-${p.id}`}
                          transform={`translate(${(2 + (p.x / 100) * 96).toFixed(2)}, ${(2 + (p.y / 100) * 60).toFixed(2)})`}
                        >
                          <circle r="2.2" fill="#080D16" stroke={safeClubAccent} strokeWidth="0.6" />
                          <text textAnchor="middle" dy="0.8" fill="#F4F7FA" fontSize="2.1" fontFamily="JetBrains Mono, monospace">
                            {p.shirt_number}
                          </text>
                        </g>
                      ))}

                      {/* Drawn custom annotations */}
                      {[
                        ...annotations,
                        ...(draftShape && drawTool !== 'none'
                          ? [{ id: 'draft', type: drawTool, ...draftShape, label: '' }]
                          : []),
                      ].map((ann) => {
                        const x1 = 2 + (ann.x1 / 100) * 96;
                        const y1 = 2 + (ann.y1 / 100) * 60;
                        const x2 = 2 + (ann.x2 / 100) * 96;
                        const y2 = 2 + (ann.y2 / 100) * 60;
                        if (ann.type === 'zone') {
                          return (
                            <rect
                              key={ann.id}
                              x={Math.min(x1, x2)}
                              y={Math.min(y1, y2)}
                              width={Math.abs(x2 - x1)}
                              height={Math.abs(y2 - y1)}
                              rx="1.2"
                              fill="#F59E0B"
                              fillOpacity="0.22"
                              stroke="#F59E0B"
                              strokeWidth="0.45"
                              strokeDasharray="1.5 1"
                            />
                          );
                        }
                        return (
                          <line
                            key={ann.id}
                            x1={x1}
                            y1={y1}
                            x2={x2}
                            y2={y2}
                            stroke={ann.type === 'arrow' ? '#C6FF38' : '#00D9FF'}
                            strokeWidth="0.6"
                            strokeDasharray={ann.type === 'run' ? '1.6 1.1' : undefined}
                            markerEnd={ann.type === 'arrow' ? 'url(#sketch-arrow-volt)' : 'url(#sketch-arrow-cyan)'}
                          />
                        );
                      })}
                    </svg>
                  </div>
                </div>
              </div>

              {/* Desktop 4/12 cols: Controls, 9 Sliders, Comparison & Share/Export */}
              <aside className="lg:col-span-4 flex flex-col gap-4 min-w-0">
                {/* Formation Presets & Sliders Panel */}
                <div className="rounded-xl bg-[#0F1A2B]/95 border border-[#253650] p-4 flex flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-base font-bold text-[#F4F7FA] flex items-center gap-2">
                      <Sliders className="w-4 h-4 text-[#C6FF38]" />
                      Tactical Shape Controls
                    </h2>
                    <button
                      type="button"
                      onClick={() => {
                        setFormationPreset('default');
                        setSliders(DEFAULT_SLIDERS);
                        setImportedPlayers(null);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] text-[#94A3B8] hover:text-[#C6FF38]"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  </div>

                  {/* Formation Preset Selector */}
                  <div>
                    <div className="text-[11px] font-mono text-[#94A3B8] uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                      <Layers className="w-3 h-3 text-[#00D9FF]" />
                      Formation Preset
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(['default', '4-3-3', '4-2-3-1', '3-5-2', '3-4-2-1', '4-4-2'] as FormationPresetKey[]).map(
                        (preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => {
                              setFormationPreset(preset);
                              setImportedPlayers(null);
                            }}
                            className={`px-2.5 py-1 rounded-md text-xs font-mono border transition-colors ${
                              formationPreset === preset
                                ? 'bg-[#C6FF38] text-[#080D16] border-[#C6FF38] font-bold'
                                : 'bg-[#15243A] text-[#94A3B8] border-[#253650] hover:text-[#F4F7FA]'
                            }`}
                          >
                            {preset === 'default' ? 'Club Base' : preset}
                          </button>
                        ),
                      )}
                    </div>
                  </div>

                  {/* 9 Interactive Tactical Sliders */}
                  <div className="flex flex-col gap-2.5 max-h-[320px] overflow-y-auto pr-1">
                    {SLIDER_METADATA.map((s) => (
                      <div key={s.key} className="text-xs">
                        <div className="flex items-center justify-between text-[#F4F7FA] mb-1">
                          <span className="font-medium text-[11px]">{s.label}</span>
                          <span className="font-mono text-[11px] text-[#00D9FF] tabular-nums">
                            {sliders[s.key]}
                          </span>
                        </div>
                        <input
                          aria-label={s.label}
                          type="range"
                          min={0}
                          max={100}
                          step={1}
                          value={sliders[s.key]}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setSliders((prev) => ({ ...prev, [s.key]: val }));
                          }}
                          className="w-full accent-[#C6FF38] h-1.5 cursor-pointer"
                        />
                        <div className="flex justify-between text-[10px] text-[#94A3B8]">
                          <span>{s.low}</span>
                          <span>{s.high}</span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Side-by-Side Baseline vs Custom Tactical Comparison */}
                  {baselineMetrics && customMetrics && (
                    <div className="rounded-lg bg-[#15243A] border border-[#253650] p-3 text-xs tabular-nums">
                      <div className="font-mono text-[10px] uppercase tracking-wider text-[#00D9FF] mb-2">
                        Baseline vs Custom Setup Delta
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div>
                          <div className="text-[10px] text-[#94A3B8]">Line Height</div>
                          <div className="font-mono font-bold text-[#F4F7FA]">
                            {customMetrics.avgLineX}%
                          </div>
                          <div className="text-[10px] text-[#C6FF38]">
                            {(customMetrics.avgLineX - baselineMetrics.avgLineX >= 0 ? '+' : '')}
                            {(customMetrics.avgLineX - baselineMetrics.avgLineX).toFixed(1)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#94A3B8]">Depth Span</div>
                          <div className="font-mono font-bold text-[#F4F7FA]">
                            {customMetrics.depthSpan}m
                          </div>
                          <div className="text-[10px] text-[#00D9FF]">
                            {(customMetrics.depthSpan - baselineMetrics.depthSpan >= 0 ? '+' : '')}
                            {(customMetrics.depthSpan - baselineMetrics.depthSpan).toFixed(1)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-[#94A3B8]">Width Span</div>
                          <div className="font-mono font-bold text-[#F4F7FA]">
                            {customMetrics.widthSpan}m
                          </div>
                          <div className="text-[10px] text-[#C6FF38]">
                            {(customMetrics.widthSpan - baselineMetrics.widthSpan >= 0 ? '+' : '')}
                            {(customMetrics.widthSpan - baselineMetrics.widthSpan).toFixed(1)}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Import / Export / Share Actions */}
                  <div className="flex flex-wrap gap-2 pt-1 border-t border-[#253650]">
                    <button
                      type="button"
                      onClick={handleExportSetupJson}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#15243A] border border-[#253650] text-xs font-medium text-[#F4F7FA] hover:border-[#C6FF38]"
                    >
                      <Download className="w-3.5 h-3.5 text-[#C6FF38]" />
                      Export JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => importInputRef.current?.click()}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#15243A] border border-[#253650] text-xs font-medium text-[#F4F7FA] hover:border-[#00D9FF]"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#00D9FF]" />
                      Import JSON
                    </button>
                    <input
                      ref={importInputRef}
                      type="file"
                      accept="application/json"
                      onChange={handleImportJson}
                      className="sr-only"
                    />
                    <button
                      type="button"
                      onClick={handleCopyShareLink}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#C6FF38] text-[#080D16] text-xs font-bold hover:opacity-90"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <Copy className="w-3 h-3" />
                      Copy Shareable URL Setup
                    </button>
                  </div>
                </div>

                {/* Club Tactical Profile Card */}
                <div
                  className="rounded-xl bg-[#0F1A2B]/95 p-4 sm:p-5 border"
                  style={{
                    borderColor: `${safeClubAccent}55`,
                    backgroundImage: `radial-gradient(circle at 12% 16%, ${safeClubAccent}18, transparent 54%)`,
                  }}
                >
                  <div className="flex items-start gap-3">
                    {team && (
                      <ClubKitBadge
                        teamId={team.id}
                        primaryColor={team.primary_color}
                        secondaryColor={team.secondary_color}
                        tla={team.tla}
                        size="sm"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs text-[#94A3B8] truncate">
                        <span className="font-semibold" style={{ color: safeClubAccent }}>
                          {tactics.appointment.team_name}
                        </span>{' '}
                        · Appointed {tactics.appointment.valid_from}
                      </div>
                      <h2 className="mt-1 font-display text-lg sm:text-xl font-bold text-[#F4F7FA] truncate">
                        {tactics.manager.name}
                      </h2>
                    </div>
                  </div>
                  <div className="mt-3 font-mono text-xs text-[#C6FF38] tabular-nums break-words">
                    {tactics.profile.base_formation} → {tactics.profile.in_possession_shape} (Att) / {tactics.profile.out_of_possession_block} (Def)
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#253650] flex flex-col gap-1.5 text-xs">
                    <div>
                      <span className="text-[#94A3B8]">Buildup:</span>{' '}
                      <span className="text-[#F4F7FA]">{tactics.profile.buildup_structure}</span>
                    </div>
                    <div>
                      <span className="text-[#94A3B8]">Pressing Triggers:</span>{' '}
                      <span className="text-[#F4F7FA]">{tactics.profile.pressing_triggers}</span>
                    </div>
                    <div>
                      <span className="text-[#94A3B8]">Rest Defense:</span>{' '}
                      <span className="text-[#F4F7FA]">{tactics.profile.rest_defense}</span>
                    </div>
                  </div>
                </div>
              </aside>
            </div>
          </div>

          {team && effectiveSnap && (
            <TacticalHeatmap
              homeTeam={{
                teamId: team.id,
                name: team.name,
                shortName: team.short_name,
                tla: team.tla,
                accentColor: safeClubAccent,
                formation: effectiveSnap.formation_label || tactics?.profile.base_formation,
                players: effectiveSnap.players,
              }}
              phase={phase}
              onPhaseChange={setPhase}
              title={`${team.short_name} Spatial Activity Heatmap`}
              subtitle="Synchronized with your live tactical adjustments and 11-node formation coordinates above."
            />
          )}
        </>
      )}
    </div>
  );
};
