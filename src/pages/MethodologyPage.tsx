import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '../lib/api';
import { DataFreshnessStrip, EmptyState, LoadingSkeleton } from '../components/common/DataFreshnessStrip';
import { ClubTlaBadge } from '../components/common/FootballMotifs';

export const MethodologyPage: React.FC = () => {
  const statusQuery = useQuery({ queryKey: ['data-status'], queryFn: api.getDataStatus });
  const methQuery = useQuery({ queryKey: ['methodology'], queryFn: api.getMethodology });

  const meth = methQuery.data;
  const activeModel = meth?.models?.[0];

  const calChartData = (activeModel?.calibration || []).map((b) => ({
    bin: b.bin_label,
    predictedPct: Number((b.predicted_avg * 100).toFixed(1)),
    observedPct: Number((b.observed_freq * 100).toFixed(1)),
    idealPct: Number((b.predicted_avg * 100).toFixed(1)),
    count: b.count,
  }));

  const comparisonData = meth?.model_comparison || [];
  const eloRankings = meth?.elo_rankings || [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00D9FF]">
          PITCH//IQ Quantitative Evaluation
        </div>
        <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#F4F7FA]">
          Model Performance, Calibration &amp; Elo Power Rankings
        </h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Out-of-sample walk-forward comparison across Pure Poisson, Dixon–Coles Poisson, and Elo + Dixon–Coles Hybrid models.
        </p>
      </div>

      <DataFreshnessStrip
        status={statusQuery.data}
        isLoading={statusQuery.isLoading}
        error={statusQuery.error as Error | null}
      />

      {methQuery.isError ? (
        <EmptyState
          title="Unable to Load Methodology Diagnostics"
          description={(methQuery.error as Error)?.message || 'Methodology API request failed.'}
          actionLabel="Retry"
          onAction={() => methQuery.refetch()}
        />
      ) : methQuery.isLoading || !meth ? (
        <LoadingSkeleton rows={4} height="h-28" />
      ) : (
        <>
          {/* Model Version & Out-of-Sample Backtest Metrics */}
          {activeModel && (
            <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 rounded-xl floodlit-card p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="text-xs text-[#C6FF38] font-mono">{activeModel.version_tag}</div>
                  <h2 className="mt-1 font-display text-lg font-bold text-[#F4F7FA]">
                    {activeModel.algorithm}
                  </h2>
                  <p className="mt-2 text-xs text-[#94A3B8] leading-relaxed">{activeModel.notes}</p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
                  <div className="rounded-lg bg-[#0F1A2B] border border-[#253650] p-3">
                    <div className="text-[#94A3B8]">Model Brier Score</div>
                    <div className="font-mono text-lg font-bold text-[#00D9FF] mt-0.5">
                      {activeModel.brier_score.toFixed(4)}
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      Baseline: {activeModel.baseline_brier.toFixed(4)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#0F1A2B] border border-[#253650] p-3">
                    <div className="text-[#94A3B8]">Multi-class Log Loss</div>
                    <div className="font-mono text-lg font-bold text-[#C6FF38] mt-0.5">
                      {activeModel.log_loss.toFixed(4)}
                    </div>
                    <div className="text-[11px] text-[#94A3B8]">
                      Baseline: {activeModel.baseline_log_loss.toFixed(4)}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#0F1A2B] border border-[#253650] p-3">
                    <div className="text-[#94A3B8]">Dixon–Coles ρ</div>
                    <div className="font-mono text-base font-semibold text-[#F4F7FA] mt-0.5">
                      {activeModel.dixon_coles_rho}
                    </div>
                  </div>
                  <div className="rounded-lg bg-[#0F1A2B] border border-[#253650] p-3">
                    <div className="text-[#94A3B8]">Backtest Sample</div>
                    <div className="font-mono text-base font-semibold text-[#F4F7FA] mt-0.5">
                      {activeModel.sample_matches} matches
                    </div>
                  </div>
                </div>
              </div>

              {/* Reliability / Calibration Chart + Accessible Table */}
              <div className="lg:col-span-7 rounded-xl floodlit-card p-5">
                <h2 className="font-display text-base font-semibold text-[#F4F7FA]">
                  Walk-Forward Calibration Curve (Out-of-Sample)
                </h2>
                <p className="text-xs text-[#94A3B8] mt-0.5">
                  Compares predicted probability bins against observed match outcome frequency (strictly causal).
                </p>

                <div className="h-60 mt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={calChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                      <XAxis dataKey="bin" stroke="#94A3B8" fontSize={12} />
                      <YAxis stroke="#94A3B8" fontSize={12} unit="%" domain={[0, 100]} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0F1A2B', borderColor: '#253650', fontSize: '12px', color: '#F4F7FA' }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Line type="monotone" dataKey="idealPct" name="Perfect Calibration" stroke="#00D9FF" strokeDasharray="4 4" dot={false} />
                      <Line type="monotone" dataKey="observedPct" name="Observed Frequency" stroke="#C6FF38" strokeWidth={2.5} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-xs text-left tabular-nums">
                    <thead>
                      <tr className="border-b border-[#253650] text-[#94A3B8]">
                        <th className="py-1.5">Probability Bin</th>
                        <th className="py-1.5 text-right">Predicted Avg</th>
                        <th className="py-1.5 text-right">Observed Freq</th>
                        <th className="py-1.5 text-right">Outcome Samples</th>
                      </tr>
                    </thead>
                    <tbody>
                      {calChartData.map((row) => (
                        <tr key={row.bin} className="border-b border-[#253650]/60">
                          <td className="py-1.5 font-mono text-[#F4F7FA]">{row.bin}</td>
                          <td className="py-1.5 text-right font-mono text-[#00D9FF]">{row.predictedPct}%</td>
                          <td className="py-1.5 text-right font-mono text-[#C6FF38]">{row.observedPct}%</td>
                          <td className="py-1.5 text-right font-mono text-[#94A3B8]">{row.count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </section>
          )}

          {/* Multi-Model Backtest Comparison */}
          {comparisonData.length > 0 && (
            <section className="rounded-xl floodlit-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#F4F7FA]">
                    Out-of-Sample Multi-Model Benchmark
                  </h2>
                  <p className="text-xs text-[#94A3B8] mt-0.5">
                    Chronological walk-forward accuracy, Brier score, and Log Loss evaluated without future data leakage.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7 overflow-x-auto">
                  <table className="w-full text-xs text-left tabular-nums">
                    <thead>
                      <tr className="border-b border-[#253650] text-[#94A3B8]">
                        <th className="py-2 pr-3">Model Architecture</th>
                        <th className="py-2 px-3 text-right">Brier ↓</th>
                        <th className="py-2 px-3 text-right">Log Loss ↓</th>
                        <th className="py-2 px-3 text-right">1X2 Acc ↑</th>
                        <th className="py-2 pl-3 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comparisonData.map((m) => (
                        <tr key={m.key} className="border-b border-[#253650]/60">
                          <td className="py-2.5 pr-3 font-medium text-[#F4F7FA]">
                            {m.label}
                            <span className="ml-2 font-mono text-[10px] text-[#94A3B8]">
                              ρ={m.rho} · elo={m.elo_weight}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-[#00D9FF]">
                            {m.brier_score.toFixed(4)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-[#F4F7FA]">
                            {m.log_loss.toFixed(4)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-mono text-[#C6FF38]">
                            {m.accuracy_pct.toFixed(1)}%
                          </td>
                          <td className="py-2.5 pl-3 text-right font-mono text-[11px]">
                            {m.is_active ? (
                              <span className="px-2 py-0.5 rounded bg-[#C6FF38]/20 text-[#C6FF38] font-bold">
                                ACTIVE
                              </span>
                            ) : (
                              <span className="text-[#94A3B8]">Benchmark</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="lg:col-span-5 h-52">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={comparisonData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                      <XAxis dataKey="key" stroke="#94A3B8" fontSize={11} />
                      <YAxis stroke="#94A3B8" fontSize={11} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0F1A2B', borderColor: '#253650', fontSize: '12px', color: '#F4F7FA' }}
                      />
                      <Bar dataKey="accuracy_pct" name="1X2 Accuracy %" fill="#C6FF38" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </section>
          )}

          {/* Club Elo & Strength Rankings */}
          {eloRankings.length > 0 && (
            <section className="rounded-xl floodlit-card p-5">
              <h2 className="font-display text-lg font-bold text-[#F4F7FA]">
                Current Sequential Elo &amp; Recency-Weighted Strength Ratings
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5 mb-4">
                Computed causally from completed 2026–27 matches using K=22 with home-field +65 Elo offset and exponential time decay.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left tabular-nums">
                  <thead>
                    <tr className="border-b border-[#253650] text-[#94A3B8]">
                      <th className="py-2 pr-3">#</th>
                      <th className="py-2 px-3">Club</th>
                      <th className="py-2 px-3 text-right">Elo Rating</th>
                      <th className="py-2 px-3 text-right">Attack Log</th>
                      <th className="py-2 px-3 text-right">Defense Log (lower = stronger)</th>
                      <th className="py-2 pl-3 text-right">Matches</th>
                    </tr>
                  </thead>
                  <tbody>
                    {eloRankings.map((row, idx) => (
                      <tr key={row.team_id} className="border-b border-[#253650]/50 hover:bg-[#0F1A2B]/60">
                        <td className="py-2 pr-3 font-mono text-[#94A3B8]">{idx + 1}</td>
                        <td className="py-2 px-3">
                          <div className="flex items-center gap-2">
                            <ClubTlaBadge
                              teamId={row.team_id}
                              tla={row.tla}
                              primaryColor={row.primary_color}
                              size="sm"
                            />
                            <span className="font-semibold text-[#F4F7FA]">{row.short_name}</span>
                          </div>
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-[#C6FF38]">
                          {row.elo_rating.toFixed(1)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-[#00D9FF]">
                          {row.attack_log >= 0 ? '+' : ''}{row.attack_log.toFixed(3)}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-[#F4F7FA]">
                          {row.defense_log >= 0 ? '+' : ''}{row.defense_log.toFixed(3)}
                        </td>
                        <td className="py-2 pl-3 text-right font-mono text-[#94A3B8]">
                          {row.matches_played}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Reference Inspection & Limitations */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-xl floodlit-card p-5 text-xs">
              <h2 className="font-display text-base font-semibold text-[#F4F7FA]">
                Real Data Provider Architecture
              </h2>
              <p className="mt-1.5 text-[#94A3B8] leading-relaxed">
                Synchronizes automatically via zero-key <code className="text-[#C6FF38]">ESPN Live EPL API (eng.1)</code> by default, or <code className="text-[#00D9FF]">football-data.org</code> when <code className="text-[#C6FF38]">FOOTBALL_DATA_API_KEY</code> is set server-side.
              </p>
              <div className="mt-3">
                <div className="font-semibold text-[#00D9FF]">Active Modeling Pipeline</div>
                <ul className="mt-1 flex flex-col gap-1 text-[#94A3B8]">
                  {meth.reference_inspiration.reusable_ideas.map((idea) => (
                    <li key={idea}>• {idea}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-xl floodlit-card p-5 text-xs">
              <h2 className="font-display text-base font-semibold text-[#F4F7FA]">
                Honest Modeling Limitations
              </h2>
              <ul className="mt-3 flex flex-col gap-2 text-[#94A3B8] leading-relaxed">
                {meth.limitations.map((lim) => (
                  <li key={lim}>• {lim}</li>
                ))}
              </ul>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
