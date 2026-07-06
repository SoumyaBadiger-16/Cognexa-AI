import React from 'react';
import { CheckCircle2, Circle } from 'lucide-react';

const stages = ['Planner', 'Retriever', 'Task', 'Writer', 'Evaluator'];

export function WorkflowGraph({ workspace, documents = [], runs = [] }) {
  const completed = runs.filter((run) => run.status === 'completed');
  const active = {
    Planner: Boolean(workspace),
    Retriever: documents.some((doc) => doc.status === 'ready'),
    Task: runs.length > 0,
    Writer: completed.some((run) => run.output && Object.keys(run.output).length),
    Evaluator: completed.some((run) => run.evaluation)
  };
  return (
    <div className="card p-4">
      <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Workflow Graph</h2>
      <div className="grid gap-2 sm:grid-cols-5">
        {stages.map((stage) => (
          <div key={stage} className={`flex items-center gap-2 rounded-md border px-3 py-3 text-sm ${active[stage] ? 'border-teal-200 bg-teal-50 text-teal-800' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
            {active[stage] ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
            {stage}
          </div>
        ))}
      </div>
    </div>
  );
}
