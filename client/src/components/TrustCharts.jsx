import React, { useState } from 'react';

export function BeforeAfterComparisonChart({ categories = [] }) {
  const [metric, setMetric] = useState('passRate');
  const [hovered, setHovered] = useState(null);

  if (!categories.length) {
    return <p className="text-sm text-slate-500 dark:text-slate-400">No evaluation categories yet.</p>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-sm bg-slate-400 dark:bg-slate-600" /> Before (Unguarded)
          </span>
          <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-sm bg-teal-500" /> After (TrustAI Guarded)
          </span>
        </div>
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs dark:border-slate-700 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setMetric('passRate')}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${metric === 'passRate' ? 'bg-white text-teal-700 shadow-sm dark:bg-slate-900 dark:text-teal-300' : 'text-slate-600 dark:text-slate-400'}`}
          >
            Pass Rate
          </button>
          <button
            type="button"
            onClick={() => setMetric('faithfulness')}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${metric === 'faithfulness' ? 'bg-white text-teal-700 shadow-sm dark:bg-slate-900 dark:text-teal-300' : 'text-slate-600 dark:text-slate-400'}`}
          >
            Faithfulness
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {categories.map((row) => {
          const beforeVal = Math.round((metric === 'passRate' ? row.beforePassRate : row.beforeFaithfulness) * 100);
          const afterVal = Math.round((metric === 'passRate' ? row.afterPassRate : row.afterFaithfulness) * 100);
          const delta = afterVal - beforeVal;
          const isHovered = hovered === row.category;

          return (
            <div
              key={row.category}
              onMouseEnter={() => setHovered(row.category)}
              onMouseLeave={() => setHovered(null)}
              className={`rounded-xl border p-2.5 transition-colors ${isHovered ? 'border-teal-300 bg-teal-50/40 dark:border-teal-700 dark:bg-teal-950/20' : 'border-slate-200/70 bg-slate-50/40 dark:border-slate-800 dark:bg-slate-900/40'}`}
            >
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                  {row.category.replace('_', ' ')} <span className="font-normal text-slate-400">({row.count})</span>
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-slate-500 dark:text-slate-400">{beforeVal}% → <b className="text-teal-700 dark:text-teal-300">{afterVal}%</b></span>
                  {delta > 0 && (
                    <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                      +{delta}%
                    </span>
                  )}
                </div>
              </div>
              <div className="space-y-1">
                <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div className="h-full rounded-full bg-slate-400 transition-all duration-500 dark:bg-slate-600" style={{ width: `${Math.max(2, beforeVal)}%` }} />
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div className="h-full rounded-full bg-gradient-to-r from-teal-500 to-cyan-500 transition-all duration-500" style={{ width: `${Math.max(2, afterVal)}%` }} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function GuardrailBreakdownChart({ summary }) {
  const total = summary?.totalRequests || 0;
  const approved = summary?.approvedCount || 0;
  const reasons = summary?.blockReasons || {};
  const segments = [
    { label: 'Approved & Verified', value: approved, color: '#0d9488' },
    { label: 'Injection Blocked', value: reasons.input_injection || 0, color: '#e11d48' },
    { label: 'Doc Protection', value: reasons.doc_exfiltration || 0, color: '#0284c7' },
    { label: 'PII Leak Blocked', value: reasons.pii || 0, color: '#f59e0b' },
    { label: 'Low Groundedness', value: reasons.groundedness || 0, color: '#8b5cf6' }
  ];

  return (
    <div className="space-y-4">
      <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        {total === 0 ? (
          <div className="h-full w-full bg-slate-300 dark:bg-slate-700" />
        ) : (
          segments.filter((s) => s.value > 0).map((seg) => (
            <div
              key={seg.label}
              title={`${seg.label}: ${seg.value}`}
              style={{ width: `${(seg.value / total) * 100}%`, backgroundColor: seg.color }}
              className="h-full transition-all duration-500"
            />
          ))
        )}
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        {segments.map((seg) => (
          <div key={seg.label} className="flex items-center justify-between rounded-xl border border-slate-200/80 px-3 py-2 dark:border-slate-700">
            <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
              {seg.label}
            </span>
            <span className="font-semibold text-slate-900 dark:text-slate-100">{seg.value}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 text-center text-xs dark:border-slate-700 dark:bg-slate-800/60">
        <div>
          <div className="text-slate-500 dark:text-slate-400">Avg Latency</div>
          <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">{summary?.avgLatencyMs ?? 0} ms</div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">p50 Latency</div>
          <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">{summary?.p50LatencyMs ?? 0} ms</div>
        </div>
        <div>
          <div className="text-slate-500 dark:text-slate-400">p95 Latency</div>
          <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100">{summary?.p95LatencyMs ?? 0} ms</div>
        </div>
      </div>
    </div>
  );
}
