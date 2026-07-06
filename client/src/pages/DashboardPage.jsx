import React from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Activity, ArrowRight, FileText, PanelsTopLeft, Sparkles, Workflow } from 'lucide-react';
import { api } from '../api/client.js';
import { shortDate, statusClass } from '../utils/format.js';

export function DashboardPage() {
  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: async () => (await api.get('/dashboard')).data });
  if (isLoading) return <p>Loading dashboard...</p>;
  const cards = [
    ['Workspaces', data.counts.workspaces, PanelsTopLeft],
    ['Documents', data.counts.documents, FileText],
    ['Ready Docs', data.counts.readyDocuments, Activity],
    ['Workflow Runs', data.counts.runs, Workflow]
  ];
  const quickActions = [
    { label: 'Create workspace', hint: 'Group files and automate the next step' },
    { label: 'Review documents', hint: 'Inspect the latest uploads' },
    { label: 'Check runs', hint: 'See what completed recently' }
  ];
  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-teal-100 bg-gradient-to-br from-teal-700 via-cyan-600 to-sky-700 p-6 text-white shadow-xl shadow-teal-200/70 dark:border-teal-800/50 dark:shadow-none">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-teal-50">
              <Sparkles className="h-3.5 w-3.5" /> Live operations
            </div>
            <h1 className="text-3xl font-semibold tracking-tight">Welcome to Cognexa AI</h1>
            <p className="mt-2 max-w-2xl text-sm text-teal-50">Turn documents into polished workflows with a calmer, more focused workspace.</p>
          </div>
          <Link className="btn rounded-full border-white/40 bg-white/15 text-white shadow-lg hover:bg-white/25" to="/workspaces">Open workspaces</Link>
        </div>
      </div>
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
              <button key={action.label} type="button" className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-left text-sm transition-colors hover:border-teal-300 hover:bg-teal-50 dark:border-slate-700 dark:bg-slate-800 dark:hover:border-teal-700 dark:hover:bg-slate-700">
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
            <div className="flex items-center gap-2">
              <span className={`rounded-full border px-2 py-1 text-xs ${statusClass(run.status)}`}>{run.status}</span>
              <span className="text-slate-500 dark:text-slate-400">{shortDate(run.createdAt)}</span>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}
