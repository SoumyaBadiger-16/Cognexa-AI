import React from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Plus } from 'lucide-react';
import { api } from '../api/client.js';

export function WorkspacesPage() {
  const queryClient = useQueryClient();
  const { register, handleSubmit, reset } = useForm();
  const { data = [], isLoading } = useQuery({ queryKey: ['workspaces'], queryFn: async () => (await api.get('/workspaces')).data });
  const create = useMutation({
    mutationFn: (values) => api.post('/workspaces', values),
    onSuccess: () => {
      reset();
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    }
  });
  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <form onSubmit={handleSubmit((values) => create.mutate(values))} className="card h-fit p-4">
        <h1 className="mb-1 text-xl font-semibold">Workspaces</h1>
        <p className="mb-4 text-sm text-slate-500">Create a document workspace.</p>
        <label className="mb-3 block text-sm font-medium">Name<input className="input mt-1" {...register('name', { required: true })} /></label>
        <label className="mb-3 block text-sm font-medium">Description<textarea className="input mt-1 min-h-24" {...register('description')} /></label>
        <label className="mb-4 block text-sm font-medium">Color<input type="color" className="mt-1 h-10 w-16 rounded border border-slate-300" defaultValue="#0f766e" {...register('color')} /></label>
        <button className="btn btn-primary w-full" disabled={create.isPending}><Plus className="h-4 w-4" /> Create</button>
      </form>
      <section className="grid gap-3 md:grid-cols-2">
        {isLoading ? <p>Loading...</p> : data.map((workspace) => (
          <Link key={workspace.id || workspace._id} to={`/workspaces/${workspace.id || workspace._id}`} className="card p-4 hover:border-teal-300">
            <div className="mb-3 h-2 w-16 rounded" style={{ backgroundColor: workspace.color }} />
            <h2 className="font-semibold">{workspace.name}</h2>
            <p className="mt-1 text-sm text-slate-500">{workspace.description || 'No description'}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
