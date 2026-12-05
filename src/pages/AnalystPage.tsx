import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { AlertTriangle, Bot, ChevronDown, ChevronUp, Database, Send, Sparkles } from 'lucide-react';
import { api } from '../lib/api';
import { useAppPreferences } from '../lib/quality';
import { DataFreshnessStrip } from '../components/common/DataFreshnessStrip';

interface ChatTurn {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  meta?: string;
}

const QUICK_PROMPTS = [
  'Analyze the current Premier League title race and Elo rankings.',
  'Which upcoming matchweek fixture looks closest in win probabilities?',
  'Compare my selected focus club strength vs league average.',
  'Explain how Dixon-Coles, Elo, and time decay combine in our model.',
];

export const AnalystPage: React.FC = () => {
  const { selectedTeamId, selectedFixtureId } = useAppPreferences();
  const [question, setQuestion] = useState('');
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const [refOpen, setRefOpen] = useState(false);

  const statusQuery = useQuery({ queryKey: ['data-status'], queryFn: api.getDataStatus });
  const standingsQuery = useQuery({ queryKey: ['standings'], queryFn: api.getStandings });
  const fixturesQuery = useQuery({
    queryKey: ['fixtures', 'analyst-context'],
    queryFn: () => api.getFixtures({ status: 'SCHEDULED', limit: 15 }),
  });

  const [ctxTeamId, setCtxTeamId] = useState<string>(selectedTeamId || '');
  const [ctxFixtureId, setCtxFixtureId] = useState<string>(selectedFixtureId || '');

  const chatMutation = useMutation({
    mutationFn: (q: string) =>
      api.analystChat({
        question: q,
        teamId: ctxTeamId || undefined,
        fixtureId: ctxFixtureId || undefined,
      }),
    onSuccess: (res) => {
      setTurns((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: res.answer,
          meta: `${res.model} · Grounded in ${res.dataProvider} (${new Date(res.generatedAt).toLocaleTimeString()})`,
        },
      ]);
    },
    onError: (err: Error) => {
      setTurns((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'error',
          text: err.message,
          meta: 'Gemini API request could not complete — verify GEMINI_API_KEY in Settings > Secrets.',
        },
      ]);
    },
  });

  const submitPrompt = (rawText?: string) => {
    const q = (rawText ?? question).trim();
    if (q.length < 2 || chatMutation.isPending) return;
    setTurns((prev) => [...prev, { id: `u-${Date.now()}`, role: 'user', text: q }]);
    if (!rawText) setQuestion('');
    chatMutation.mutate(q);
  };

  const teams = standingsQuery.data?.standings || [];
  const fixtures = fixturesQuery.data?.items || [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <div className="text-[11px] font-mono uppercase tracking-[0.16em] text-[#00D9FF]">
          PITCH//IQ Grounded Gemini Intelligence
        </div>
        <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#F4F7FA]">
          AI Football Analyst
        </h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Ask tactical, Elo, fixture probability, or standings questions grounded strictly in verified SQLite data via server-side Gemini.
        </p>
      </div>

      <DataFreshnessStrip
        status={statusQuery.data}
        isLoading={statusQuery.isLoading}
        error={statusQuery.error as Error | null}
      />

      {/* Context Anchors & Quick Prompts */}
      <div className="rounded-xl floodlit-card p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-2">
            <label htmlFor="analyst-team" className="text-[#94A3B8]">Focus Club:</label>
            <select
              id="analyst-team"
              value={ctxTeamId}
              onChange={(e) => setCtxTeamId(e.target.value)}
              className="rounded-lg bg-[#0F1A2B] border border-[#253650] px-2.5 py-1.5 text-xs text-[#F4F7FA]"
            >
              <option value="">All 20 Clubs</option>
              {teams.map((t) => (
                <option key={t.team_id} value={t.team_id}>{t.short_name}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="analyst-fixture" className="text-[#94A3B8]">Focus Fixture:</label>
            <select
              id="analyst-fixture"
              value={ctxFixtureId}
              onChange={(e) => setCtxFixtureId(e.target.value)}
              className="rounded-lg bg-[#0F1A2B] border border-[#253650] px-2.5 py-1.5 text-xs text-[#F4F7FA]"
            >
              <option value="">League Context Only</option>
              {fixtures.map((fx) => (
                <option key={fx.id} value={fx.id}>
                  MW {fx.matchweek}: {fx.home_short} vs {fx.away_short}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp}
              type="button"
              disabled={chatMutation.isPending}
              onClick={() => submitPrompt(qp)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F1A2B] border border-[#253650] text-xs text-[#94A3B8] hover:text-[#C6FF38] hover:border-[#C6FF38]/50 transition-colors text-left"
            >
              <Sparkles className="w-3 h-3 text-[#C6FF38] shrink-0" />
              {qp}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Conversation Panel */}
      <div className="rounded-xl floodlit-card p-5 flex flex-col gap-4 min-h-[340px]">
        <div className="flex-1 flex flex-col gap-3 max-h-[460px] overflow-y-auto pr-1">
          {turns.length === 0 ? (
            <div className="my-auto text-center py-8">
              <Bot className="w-9 h-9 text-[#00D9FF] mx-auto mb-2.5" />
              <div className="font-display text-lg font-bold text-[#F4F7FA]">
                Ready for Tactical &amp; Matchday Briefing
              </div>
              <p className="text-xs text-[#94A3B8] max-w-md mx-auto mt-1">
                Prompts are answered by Gemini using only verified database standings, Elo rankings, manager setups, and Poisson distributions.
              </p>
            </div>
          ) : (
            turns.map((t) => (
              <div
                key={t.id}
                className={`rounded-xl p-4 text-sm ${
                  t.role === 'user'
                    ? 'bg-[#0F1A2B] border border-[#00D9FF]/35 ml-6 sm:ml-16'
                    : t.role === 'error'
                    ? 'bg-[#EF4444]/10 border border-[#EF4444]/45 text-[#EF4444]'
                    : 'bg-[#080D16]/75 border border-[#C6FF38]/35 mr-4 sm:mr-12'
                }`}
              >
                <div className="flex items-center gap-2 text-[11px] font-mono mb-1.5">
                  {t.role === 'user' ? (
                    <span className="text-[#00D9FF] font-bold">YOU</span>
                  ) : t.role === 'error' ? (
                    <span className="inline-flex items-center gap-1 text-[#EF4444] font-bold">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      AI ANALYST UNAVAILABLE
                    </span>
                  ) : (
                    <span className="text-[#C6FF38] font-bold">PITCH//IQ ANALYST</span>
                  )}
                  {t.meta && <span className="text-[#94A3B8]">· {t.meta}</span>}
                </div>

                {/* Safe React text rendering — never dangerouslySetInnerHTML */}
                <div className="flex flex-col gap-2 text-[#F4F7FA] leading-relaxed text-xs sm:text-sm">
                  {t.text.split('\n').map((line, i) =>
                    line.trim() ? <p key={i}>{line}</p> : null,
                  )}
                </div>
              </div>
            ))
          )}

          {chatMutation.isPending && (
            <div className="rounded-xl bg-[#080D16]/75 border border-[#253650] p-4 text-xs font-mono text-[#00D9FF]">
              Querying verified SQLite context &amp; running server-side Gemini analysis...
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitPrompt();
          }}
          className="flex items-center gap-2 pt-3 border-t border-[#253650]"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about form splits, Elo advantages, tactical matchups, or goal projections..."
            className="flex-1 rounded-xl bg-[#0F1A2B] border border-[#253650] px-4 py-2.5 text-xs sm:text-sm text-[#F4F7FA] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#C6FF38] min-h-[44px]"
          />
          <button
            type="submit"
            disabled={question.trim().length < 2 || chatMutation.isPending}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#C6FF38] text-[#080D16] text-xs font-bold uppercase tracking-wider hover:opacity-90 disabled:opacity-45 min-h-[44px]"
          >
            <Send className="w-3.5 h-3.5" />
            Ask Analyst
          </button>
        </form>
      </div>

      {/* Transparent Non-AI Verified Database Reference (clearly separated from Gemini output) */}
      <section className="rounded-xl floodlit-card overflow-hidden">
        <button
          type="button"
          onClick={() => setRefOpen((o) => !o)}
          className="w-full px-5 py-3.5 flex items-center justify-between text-xs font-mono text-[#94A3B8] hover:text-[#F4F7FA]"
        >
          <span className="inline-flex items-center gap-2">
            <Database className="w-3.5 h-3.5 text-[#00D9FF]" />
            Verified Live Database Reference (Non-AI Summary Table)
          </span>
          {refOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {refOpen && (
          <div className="px-5 pb-5 border-t border-[#253650] grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 text-xs tabular-nums">
            <div>
              <div className="font-mono text-[11px] text-[#00D9FF] mb-2">Top 6 Table Snapshot</div>
              <div className="flex flex-col gap-1">
                {teams.slice(0, 6).map((t) => (
                  <div key={t.team_id} className="flex justify-between py-1 border-b border-[#253650]/40">
                    <span className="text-[#F4F7FA]">#{t.position} {t.short_name}</span>
                    <span className="font-mono text-[#C6FF38]">{t.points} pts · GD {t.gd >= 0 ? `+${t.gd}` : t.gd}</span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <div className="font-mono text-[11px] text-[#00D9FF] mb-2">Upcoming Fixtures</div>
              <div className="flex flex-col gap-1">
                {fixtures.slice(0, 6).map((fx) => (
                  <div key={fx.id} className="flex justify-between py-1 border-b border-[#253650]/40">
                    <span className="text-[#F4F7FA]">MW {fx.matchweek}: {fx.home_tla} vs {fx.away_tla}</span>
                    <span className="font-mono text-[#94A3B8]">
                      {fx.home_xg !== null && fx.away_xg !== null
                        ? `${fx.home_xg.toFixed(2)}–${fx.away_xg.toFixed(2)} xG`
                        : 'Pending'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
