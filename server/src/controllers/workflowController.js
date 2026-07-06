import { repository } from '../services/repository.js';
import { runWorkflow } from '../agents/workflowEngine.js';
import { httpError } from '../utils/httpError.js';

async function ensureWorkspace(userId, workspaceId) {
  const workspace = await repository.getById('workspaces', workspaceId);
  if (!workspace || workspace.userId !== userId) throw httpError(404, 'Workspace not found');
  return workspace;
}

export async function listRuns(req, res) {
  res.json(await repository.getAll('workflow_runs', { userId: req.user.id, workspaceId: req.params.workspaceId }, { createdAt: -1 }));
}

export async function getRun(req, res) {
  const run = await repository.getById('workflow_runs', req.params.id);
  if (!run || run.userId !== req.user.id) throw httpError(404, 'Run not found');
  res.json(run);
}

export async function runTypedWorkflow(req, res) {
  await ensureWorkspace(req.user.id, req.params.workspaceId);
  const map = {
    summarize: 'summarize',
    compare: 'compare',
    'meeting-action-items': 'meeting_action_items',
    'research-brief': 'research_brief'
  };
  const type = map[req.params.type];
  if (!type) throw httpError(404, 'Workflow not found');
  if (type === 'compare' && (!Array.isArray(req.body.documentIds) || req.body.documentIds.length < 2)) {
    throw httpError(400, 'Compare requires at least 2 documents');
  }
  res.status(201).json(await runWorkflow({ userId: req.user.id, workspaceId: req.params.workspaceId, type, input: req.body, title: type }));
}
