import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { api } from '../api/client.js';
import { shortDate, statusClass } from '../utils/format.js';

function JsonBlock({ value }) {
  return <pre className="overflow-auto rounded-md bg-slate-950 p-4 text-xs text-slate-100">{JSON.stringify(value || {}, null, 2)}</pre>;
}

export function RunDetailPage() {
  const { runId } = useParams();
  const { data: run, isLoading } = useQuery({ queryKey: ['run', runId], queryFn: async () => (await api.get(`/runs/${runId}`)).data, refetchInterval: 4000 });
  if (isLoading) return <p>Loading run...</p>;
  return (
    <div className="space-y-6">
      <Link to={`/workspaces/${run.workspaceId}`} className="btn w-fit"><ArrowLeft className="h-4 w-4" /> Workspace</Link>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{run.title || run.type}</h1>
          <p className="text-sm text-slate-500">{run.type} · {shortDate(run.createdAt)}</p>
        </div>
        <span className={`rounded-full border px-3 py-1 text-sm ${statusClass(run.status)}`}>{run.status}</span>
      </header>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-4"><h2 className="mb-3 font-semibold">Input</h2><JsonBlock value={run.input} /></section>
        <section className="card p-4"><h2 className="mb-3 font-semibold">Output</h2><JsonBlock value={run.output} /></section>
      </div>
      <section className="card overflow-hidden">
        <div className="border-b border-slate-200 px-4 py-3 font-semibold">Citations</div>
        {(run.citations || []).length === 0 ? <p className="p-4 text-sm text-slate-500">No citations captured.</p> : run.citations.map((citation, index) => (
          <div key={`${citation.documentId}-${index}`} className="border-b border-slate-100 px-4 py-3 text-sm">
            <div className="font-medium">{citation.documentName} · chunk {citation.chunkIndex}</div>
            <p className="mt-1 text-slate-600">{citation.snippet}</p>
          </div>
        ))}
      </section>
      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <section className="card p-4"><h2 className="mb-3 font-semibold">Evaluation</h2><JsonBlock value={run.evaluation} /></section>
        <section className="card overflow-hidden">
          <div className="border-b border-slate-200 px-4 py-3 font-semibold">Execution Trace</div>
          {(run.trace || []).map((item, index) => (
            <div key={`${item.stage}-${index}`} className="border-b border-slate-100 px-4 py-3 text-sm">
              <div className="font-medium">{item.stage}</div>
              <div className="text-xs text-slate-500">{shortDate(item.at)}</div>
              <JsonBlock value={item.data} />
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
