import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { FileUp, MessageSquare, Play, RefreshCw, Trash2 } from 'lucide-react';
import { api } from '../api/client.js';
import { WorkflowGraph } from '../components/WorkflowGraph.jsx';
import { shortDate, statusClass } from '../utils/format.js';

function useWorkspaceData(workspaceId) {
  const workspace = useQuery({ queryKey: ['workspace', workspaceId], queryFn: async () => (await api.get(`/workspaces/${workspaceId}`)).data });
  const documents = useQuery({ queryKey: ['documents', workspaceId], queryFn: async () => (await api.get(`/workspaces/${workspaceId}/documents`)).data });
  const runs = useQuery({ queryKey: ['runs', workspaceId], queryFn: async () => (await api.get(`/workspaces/${workspaceId}/runs`)).data, refetchInterval: 5000 });
  return { workspace, documents, runs };
}

export function WorkspaceDetailPage() {
  const { workspaceId } = useParams();
  const queryClient = useQueryClient();
  const { workspace, documents, runs } = useWorkspaceData(workspaceId);
  const askForm = useForm();
  const workflowForm = useForm();

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['workspace', workspaceId] });
    queryClient.invalidateQueries({ queryKey: ['documents', workspaceId] });
    queryClient.invalidateQueries({ queryKey: ['runs', workspaceId] });
    queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  };

  const upload = useMutation({
    mutationFn: async (file) => {
      const form = new FormData();
      form.append('file', file);
      return api.post(`/workspaces/${workspaceId}/documents/upload`, form);
    },
    onSuccess: invalidate
  });
  const reprocess = useMutation({ mutationFn: (id) => api.post(`/documents/${id}/reprocess`), onSuccess: invalidate });
  const remove = useMutation({ mutationFn: (id) => api.delete(`/documents/${id}`), onSuccess: invalidate });
  const ask = useMutation({ mutationFn: (values) => api.post(`/workspaces/${workspaceId}/chat`, values), onSuccess: () => { askForm.reset(); invalidate(); } });
  const runWorkflow = useMutation({
    mutationFn: ({ type, values }) => api.post(`/workspaces/${workspaceId}/runs/${type}`, values),
    onSuccess: invalidate
  });

  if (workspace.isLoading || documents.isLoading || runs.isLoading) return <p>Loading workspace...</p>;
  const docs = documents.data || [];
  const runList = runs.data || [];
  const readyDocs = docs.filter((doc) => doc.status === 'ready');

  const launch = (type) => workflowForm.handleSubmit((values) => {
    let selected = docs.filter((doc) => values[`doc-${doc.id || doc._id}`]).map((doc) => doc.id || doc._id);
    if (type === 'compare' && selected.length < 2) selected = readyDocs.map((doc) => doc.id || doc._id);
    runWorkflow.mutate({ type, values: { prompt: values.prompt, topic: values.topic, documentIds: selected } });
  })();

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 h-2 w-20 rounded" style={{ backgroundColor: workspace.data.color }} />
          <h1 className="text-2xl font-semibold">{workspace.data.name}</h1>
          <p className="text-sm text-slate-500">{workspace.data.description || 'Workspace details'}</p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center text-sm">
          <div className="card px-4 py-2"><b>{docs.length}</b><div className="text-slate-500">Docs</div></div>
          <div className="card px-4 py-2"><b>{readyDocs.length}</b><div className="text-slate-500">Ready</div></div>
          <div className="card px-4 py-2"><b>{runList.length}</b><div className="text-slate-500">Runs</div></div>
        </div>
      </header>

      <WorkflowGraph workspace={workspace.data} documents={docs} runs={runList} />

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <section className="space-y-6">
          <div className="card p-4">
            <h2 className="mb-3 font-semibold">Upload Documents</h2>
            <label className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-slate-300 p-6 text-sm hover:bg-slate-50">
              <FileUp className="h-5 w-5 text-teal-700" />
              <span>{upload.isPending ? 'Uploading...' : 'Choose PDF, DOCX, TXT, MD, CSV, or image'}</span>
              <input className="hidden" type="file" onChange={(event) => event.target.files?.[0] && upload.mutate(event.target.files[0])} />
            </label>
          </div>

          <div className="card overflow-hidden">
            <div className="border-b border-slate-200 px-4 py-3 font-semibold">Documents</div>
            {docs.length === 0 ? <p className="p-4 text-sm text-slate-500">No documents uploaded yet.</p> : docs.map((doc) => {
              const id = doc.id || doc._id;
              return (
                <div key={id} className="grid gap-3 border-b border-slate-100 px-4 py-3 text-sm md:grid-cols-[1fr_auto_auto] md:items-center">
                  <div>
                    <div className="font-medium">{doc.originalName}</div>
                    <div className="text-slate-500">{doc.summary || doc.processingError || `${doc.fileType} file`}</div>
                  </div>
                  <span className={`w-fit rounded-full border px-2 py-1 text-xs ${statusClass(doc.status)}`}>{doc.status}</span>
                  <div className="flex gap-2">
                    <button className="btn" onClick={() => reprocess.mutate(id)} title="Reprocess"><RefreshCw className="h-4 w-4" /></button>
                    <button className="btn" onClick={() => remove.mutate(id)} title="Delete"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              );
            })}
          </div>

          <form className="card p-4">
            <h2 className="mb-3 font-semibold">Workflow Actions</h2>
            <div className="mb-3 grid gap-3 md:grid-cols-2">
              <input className="input" placeholder="Prompt" {...workflowForm.register('prompt')} />
              <input className="input" placeholder="Research topic" {...workflowForm.register('topic')} />
            </div>
            <div className="mb-4 grid gap-2 md:grid-cols-2">
              {docs.map((doc) => <label key={doc.id || doc._id} className="flex items-center gap-2 text-sm"><input type="checkbox" {...workflowForm.register(`doc-${doc.id || doc._id}`)} />{doc.originalName}</label>)}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" onClick={() => launch('summarize')}><Play className="h-4 w-4" /> Summarize</button>
              <button type="button" className="btn" onClick={() => launch('compare')} disabled={readyDocs.length < 2}>Compare</button>
              <button type="button" className="btn" onClick={() => launch('meeting-action-items')}>Action Items</button>
              <button type="button" className="btn" onClick={() => launch('research-brief')}>Research Brief</button>
            </div>
          </form>
        </section>

        <aside className="space-y-6">
          <form onSubmit={askForm.handleSubmit((values) => ask.mutate(values))} className="card p-4">
            <h2 className="mb-3 flex items-center gap-2 font-semibold"><MessageSquare className="h-4 w-4" /> Ask Workspace</h2>
            <textarea className="input min-h-28" placeholder="Ask a grounded question..." {...askForm.register('question', { required: true })} />
            <button className="btn btn-primary mt-3 w-full" disabled={ask.isPending}>Ask</button>
          </form>

          <div className="card overflow-hidden">
            <div className="border-b border-slate-200 px-4 py-3 font-semibold">Recent Runs</div>
            {runList.length === 0 ? <p className="p-4 text-sm text-slate-500">No workflow runs yet.</p> : runList.slice(0, 8).map((run) => (
              <Link key={run.id || run._id} to={`/runs/${run.id || run._id}`} className="block border-b border-slate-100 px-4 py-3 text-sm hover:bg-slate-50">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium">{run.title || run.type}</span>
                  <span className={`rounded-full border px-2 py-1 text-xs ${statusClass(run.status)}`}>{run.status}</span>
                </div>
                <div className="mt-1 text-xs text-slate-500">{shortDate(run.createdAt)}</div>
              </Link>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
