import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  ArrowRight,
  FileText,
  PanelsTopLeft,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Workflow,
  Zap
} from 'lucide-react';
import { api } from '../api/client.js';
import { TrustBadge } from '../components/TrustBadge.jsx';
import { shortDate, statusClass } from '../utils/format.js';

export function DashboardPage() {
  const navigate = useNavigate();
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await api.get('/dashboard')).data
  });
  if (isLoading) return <p>Loading dashboard...</p>;

  const trust = data.trustSummary || {};
  const cards = [
    ['Workspaces', data.counts.workspaces, PanelsTopLeft],
    ['Documents', data.counts.documents, FileText],
    ['Ready Docs', data.counts.readyDocuments, Activity],
    ['Workflow Runs', data.counts.runs, Workflow]
  ];

  const quickActions = [
    { label: 'Create workspace', hint: 'Group files and automate the next step', to: '/workspaces' },
    { label: 'Open Trust & Safety Lab', hint: 'Test guardrails, view 40 golden benchmarks', to: '/trust' },
    { label: 'Inspect recent runs', hint: 'Review citations and claim verification', to: data.recentRuns[0] ? `/runs/${data.recentRuns[0].id || data.recentRuns[0]._id}` : '/workspaces' }
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-teal-100 bg-gradient-to-br from-teal-700 via-cyan-600 to-sky-700 p-6 text-white shadow-xl shadow-teal-200/70 dark:border-teal-800/50 dark:shadow-none">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-teal-50">
              <Sparkles className="h-3.5 w-3.5" /> Trust-Verified Operations
            </div>
            <h1 className="text-3xl font-semibold tracking-tight">Welcome to Cognexa AI</h1>
            <p className="mt-2 max-w-2xl text-sm text-teal-50">
              Document intelligence protected by TrustAI: every answer is verified for prompt injection, PII safety, and sentence-level groundedness.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link className="btn rounded-full border-white/40 bg-white/15 text-white shadow-lg hover:bg-white/25" to="/trust">
              <ShieldCheck className="h-4 w-4" /> Trust &amp; Safety
            </Link>
            <Link className="btn rounded-full border-white/40 bg-white text-teal-800 shadow-lg hover:bg-teal-50" to="/workspaces">
              Open workspaces
            </Link>
          </div>
        </div>
      </div>

      {/* TrustAI Security & Quality Pulse */}
      <section className="card p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
              TrustAI Live Pulse
            </h2>
          </div>
          <Link to="/trust" className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline dark:text-teal-300">
            Open full telemetry <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="text-xs text-slate-500 dark:text-slate-400">Avg Trust Score</div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-xl font-semibold text-slate-900 dark:text-slate-100">{trust.avgTrustScore ?? 100}%</span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                Ground {Math.round((trust.avgGroundedness ?? 1) * 100)}%
              </span>
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="text-xs text-slate-500 dark:text-slate-400">Threats / Hallucinations Blocked</div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-xl font-semibold text-slate-900 dark:text-slate-100">{trust.blockedCount ?? 0} / {trust.totalRequests ?? 0}</span>
              <ShieldAlert className="h-4 w-4 text-rose-500" />
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="text-xs text-slate-500 dark:text-slate-400">Avg Pipeline Latency</div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-xl font-semibold text-slate-900 dark:text-slate-100">{trust.avgLatencyMs ?? 0} ms</span>
              <Zap className="h-4 w-4 text-amber-500" />
            </div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-800/60">
            <div className="text-xs text-slate-500 dark:text-slate-400">40-Item Quality Gates</div>
            <div className="mt-1 flex items-center justify-between">
              <span className={`text-sm font-semibold ${trust.gatesPassed ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'}`}>
                {trust.gatesPassed ? 'ALL GATES PASSING' : 'ACTION NEEDED'}
              </span>
              <ShieldCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4 lg:col-span-1">
          {cards.map(([label, value, Icon]) => (
            <div className="card group p-4 transition-all duration-200 hover:-translate-y-1 hover:shadow-lg dark:border-slate-700 dark:bg-slate-900" key={label}>
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                <Icon className="h-5 w-5" />
              </div>
              <div className="text-2xl font-semibold dark:text-slate-100">{value}</div>
              <div className="text-sm text-slate-500 dark:text-slate-400">{label}</div>
            </div>
          ))}
        </div>
        <div className="card p-4 dark:border-slate-700 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="font-semibold dark:text-slate-100">Quick actions</h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">Jump into your next step quickly.</p>
            </div>
            <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">Fast track</span>
          </div>
          <div className="space-y-2">
            {quickActions.map((action) => (
              <button
                key={action.label}
                type="button"
                onClick={() => navigate(action.to)}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-left text-sm transition-colors hover:border-teal-300 hover:bg-teal-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-teal-700 dark:hover:bg-slate-700"
              >
                <span>
                  <span className="block font-medium text-slate-700 dark:text-slate-200">{action.label}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">{action.hint}</span>
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400" />
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="card overflow-hidden dark:border-slate-700 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-700">
          <div className="font-semibold dark:text-slate-100">Recent Runs</div>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">Updated live</span>
        </div>
        {data.recentRuns.length === 0 ? <p className="p-4 text-sm text-slate-500 dark:text-slate-400">No runs yet.</p> : data.recentRuns.map((run) => (
          <Link key={run.id || run._id} to={`/runs/${run.id || run._id}`} className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 text-sm transition-colors hover:bg-teal-50/70 dark:border-slate-800 dark:hover:bg-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-medium text-slate-700 dark:text-slate-200">{run.title || run.type}</span>
            <div className="flex flex-wrap items-center gap-2">
              <TrustBadge trust={run.trust} compact />
              <span className={`rounded-full border px-2 py-1 text-xs ${statusClass(run.status)}`}>{run.status}</span>
              <span className="text-slate-500 dark:text-slate-400">{shortDate(run.createdAt)}</span>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}
