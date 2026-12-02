import React, { useState } from 'react';
import { CheckCircle2, Circle, ShieldCheck } from 'lucide-react';

const stages = [
  {
    name: 'Input Guardrail',
    hint: 'Injection, dump & length',
    detail: 'Blocks prompt injections, system-prompt extraction, full-document dump attempts, and inputs > 2000 chars before any LLM call.'
  },
  {
    name: 'Planner',
    hint: 'Query decomposition',
    detail: 'Structures the user intent and targets scoped document IDs while respecting workspace boundaries.'
  },
  {
    name: 'Retriever',
    hint: 'Policy-aware search',
    detail: 'Excludes Locked Vault files, caps excerpts on Strict documents, and scores chunks via semantic or normalized lexical matching.'
  },
  {
    name: 'Task',
    hint: 'Grounded synthesis',
    detail: 'Generates concise evidence-based answers with deterministic fallback when offline Ollama is unavailable.'
  },
  {
    name: 'Writer',
    hint: 'Schema formatting',
    detail: 'Normalizes output structure for Q&A, summaries, comparisons, action items, or research briefs.'
  },
  {
    name: 'Output Guardrail',
    hint: 'PII, leakage & 0.70 gate',
    detail: 'Scans for PII/secrets, blocks verbatim document exfiltration, and verifies sentence-level groundedness fail-closed.'
  },
  {
    name: 'Evaluator',
    hint: 'Trust score & audit',
    detail: 'Computes the composite 0–100% Trust Score, logs latency waterfalls, and masks citations on strict documents.'
  }
];

export function WorkflowGraph({ workspace, documents = [], runs = [] }) {
  const [selectedStage, setSelectedStage] = useState(null);
  const completed = runs.filter((run) => run.status === 'completed');
  const active = {
    'Input Guardrail': Boolean(workspace),
    Planner: Boolean(workspace),
    Retriever: documents.some((doc) => doc.status === 'ready'),
    Task: runs.length > 0,
    Writer: completed.some((run) => run.output && Object.keys(run.output).length),
    'Output Guardrail': completed.some((run) => run.trust && typeof run.trust.groundedness === 'number'),
    Evaluator: completed.some((run) => run.evaluation)
  };
  const selectedMeta = stages.find((s) => s.name === selectedStage);

  return (
    <div className="card space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
          <ShieldCheck className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          Interactive 7-Stage Trust Pipeline
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">Click any stage to inspect its guardrail guarantee</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-7">
        {stages.map((stage) => {
          const isSelected = selectedStage === stage.name;
          return (
            <button
              key={stage.name}
              type="button"
              onClick={() => setSelectedStage(isSelected ? null : stage.name)}
              className={`rounded-xl border px-3 py-2.5 text-left text-xs transition-all ${
                isSelected
                  ? 'border-teal-500 bg-teal-50 ring-2 ring-teal-500/25 dark:border-teal-400 dark:bg-teal-950/60'
                  : active[stage.name]
                    ? 'border-teal-200 bg-teal-50/70 text-teal-900 hover:border-teal-400 dark:border-teal-800/60 dark:bg-teal-950/30 dark:text-teal-200'
                    : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-400'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                {active[stage.name] ? <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" /> : <Circle className="h-3.5 w-3.5 shrink-0" />}
                <span className="truncate">{stage.name}</span>
              </div>
              <div className="mt-1 truncate text-[11px] opacity-80">{stage.hint}</div>
            </button>
          );
        })}
      </div>

      {selectedMeta && (
        <div className="rounded-xl border border-teal-200/80 bg-teal-50/50 px-3.5 py-2.5 text-xs text-slate-700 dark:border-teal-800/50 dark:bg-teal-950/30 dark:text-slate-200">
          <b className="text-teal-800 dark:text-teal-300">{selectedMeta.name}:</b> {selectedMeta.detail}
        </div>
      )}
    </div>
  );
}
