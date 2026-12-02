import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Code2, FileCheck2, ShieldCheck } from 'lucide-react';
import { api } from '../api/client.js';
import { ClaimVerificationPanel, TrustBadge, TrustScoreGauge } from '../components/TrustBadge.jsx';
import { shortDate, statusClass } from '../utils/format.js';

function JsonBlock({ value }) {
  return <pre className="overflow-auto rounded-md bg-slate-950 p-4 text-xs text-slate-100">{JSON.stringify(value || {}, null, 2)}</pre>;
}

export function RunDetailPage() {
  const { runId } = useParams();
  const [showRawJson, setShowRawJson] = useState(false);
  const { data: run, isLoading } = useQuery({
    queryKey: ['run', runId],
    queryFn: async () => (await api.get(`/runs/${runId}`)).data,
    refetchInterval: 4000
  });
  if (isLoading) return <p>Loading run...</p>;

  const trust = run.trust || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to={`/workspaces/${run.workspaceId}`} className="btn w-fit"><ArrowLeft className="h-4 w-4" /> Workspace</Link>
        <button type="button" onClick={() => setShowRawJson((v) => !v)} className="btn">
          <Code2 className="h-4 w-4" /> {showRawJson ? 'Hide Raw JSON' : 'Inspect Raw JSON'}
        </button>
      </div>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{run.title || run.type}</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {run.type} · {shortDate(run.createdAt)} · {trust.latencyMs ?? 0} ms total
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <TrustBadge trust={trust} />
          <span className={`rounded-full border px-3 py-1 text-sm ${statusClass(run.status)}`}>{run.status}</span>
        </div>
      </header>

      {/* TrustAI Forensic Summary */}
      {run.trust && (
        <section className="card space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
              <ShieldCheck className="h-5 w-5 text-teal-600 dark:text-teal-400" />
              TrustAI Verification Report
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Method: <b>{trust.groundednessMethod || 'claim-verification'}</b>
            </span>
          </div>

          <TrustScoreGauge score={trust.trustScore} tier={trust.trustTier} breakdown={trust.breakdown} />

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
            <b>Verdict Rationale:</b> {trust.reason || run.evaluation?.note}
          </div>

          {trust.rawAnswer && !trust.approved && (
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3 text-xs dark:border-rose-900/50 dark:bg-rose-950/30">
              <div className="mb-1 font-semibold text-rose-700 dark:text-rose-300">Blocked Draft (Intercepted by Output Guardrail)</div>
              <p className="text-rose-900 dark:text-rose-200">{trust.rawAnswer}</p>
            </div>
          )}

          <ClaimVerificationPanel claimAnalysis={trust.claimAnalysis} />
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Input</h2>
          <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-800 dark:bg-slate-800/70 dark:text-slate-100">
            {run.input?.question || run.input?.prompt || run.input?.topic || JSON.stringify(run.input)}
          </div>
          {showRawJson && <div className="mt-3"><JsonBlock value={run.input} /></div>}
        </section>

        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Final Output</h2>
          <div className="rounded-xl bg-slate-50 p-3 text-sm text-slate-800 dark:bg-slate-800/70 dark:text-slate-100">
            {run.output?.answer || run.output?.summary || run.output?.executiveSummary || run.output?.overview || JSON.stringify(run.output)}
          </div>
          {showRawJson && <div className="mt-3"><JsonBlock value={run.output} /></div>}
        </section>
      </div>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 font-semibold dark:border-slate-700">
          Retrieved Evidence &amp; Citations ({(run.citations || []).length})
        </div>
        {(run.citations || []).length === 0 ? (
          <p className="p-4 text-sm text-slate-500">No citations captured.</p>
        ) : run.citations.map((citation, index) => (
          <div key={`${citation.documentId}-${index}`} className="border-b border-slate-100 px-4 py-3 text-sm dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2 font-medium">
              <span className="inline-flex items-center gap-1.5 text-teal-700 dark:text-teal-300">
                <FileCheck2 className="h-4 w-4" />
                {citation.documentName} · chunk #{citation.chunkIndex}
              </span>
              <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                {Math.round((citation.score || 0) * 100)}% relevance ({citation.method || 'hybrid'})
              </span>
            </div>
            <p className="mt-1 text-slate-600 dark:text-slate-300">{citation.snippet}</p>
          </div>
        ))}
      </section>

      <section className="card overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 font-semibold dark:border-slate-700">
          7-Stage Execution Trace Waterfall
        </div>
        {(run.trace || []).map((item, index) => (
          <div key={`${item.stage}-${index}`} className="border-b border-slate-100 px-4 py-3 text-sm dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-semibold">{item.stage}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                  item.status === 'blocked'
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                    : item.status === 'warned'
                      ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                }`}>
                  {item.status || 'passed'}
                </span>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {item.durationMs ?? 0} ms · {shortDate(item.at)}
              </div>
            </div>
            <div className="mt-2"><JsonBlock value={item.data} /></div>
          </div>
        ))}
      </section>
    </div>
  );
}
