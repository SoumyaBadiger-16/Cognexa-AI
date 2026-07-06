import { repository } from '../services/repository.js';
import { httpError } from '../utils/httpError.js';

export async function listWorkspaces(req, res) {
  res.json(await repository.getAll('workspaces', { userId: req.user.id }, { createdAt: -1 }));
}

export async function createWorkspace(req, res) {
  const { name, description = '', color = '#2563eb' } = req.body;
  if (!name) throw httpError(400, 'Workspace name is required');
  res.status(201).json(await repository.create('workspaces', { userId: req.user.id, name, description, color }));
}

export async function getWorkspace(req, res) {
  const workspace = await repository.getOne('workspaces', { id: req.params.id, userId: req.user.id })
    || await repository.getOne('workspaces', { _id: req.params.id, userId: req.user.id });
  if (!workspace) throw httpError(404, 'Workspace not found');
  const workspaceId = workspace.id || String(workspace._id);
  const [documents, runs] = await Promise.all([
    repository.getAll('documents', { userId: req.user.id, workspaceId }),
    repository.getAll('workflow_runs', { userId: req.user.id, workspaceId }, { createdAt: -1 })
  ]);
  res.json({ ...workspace, documentsCount: documents.length, readyDocumentsCount: documents.filter((doc) => doc.status === 'ready').length, recentRuns: runs.slice(0, 5) });
}

export async function updateWorkspace(req, res) {
  const workspace = await repository.getById('workspaces', req.params.id);
  if (!workspace || workspace.userId !== req.user.id) throw httpError(404, 'Workspace not found');
  res.json(await repository.updateById('workspaces', req.params.id, req.body));
}

export async function deleteWorkspace(req, res) {
  const workspace = await repository.getById('workspaces', req.params.id);
  if (!workspace || workspace.userId !== req.user.id) throw httpError(404, 'Workspace not found');
  await repository.deleteWhere('documents', { workspaceId: req.params.id, userId: req.user.id });
  await repository.deleteWhere('document_chunks', { workspaceId: req.params.id, userId: req.user.id });
  await repository.deleteWhere('workflow_runs', { workspaceId: req.params.id, userId: req.user.id });
  await repository.deleteById('workspaces', req.params.id);
  res.json({ ok: true });
}
