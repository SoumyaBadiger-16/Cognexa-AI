import { repository } from '../services/repository.js';

export async function dashboard(req, res) {
  const [workspaces, documents, runs] = await Promise.all([
    repository.getAll('workspaces', { userId: req.user.id }),
    repository.getAll('documents', { userId: req.user.id }),
    repository.getAll('workflow_runs', { userId: req.user.id }, { createdAt: -1 })
  ]);
  res.json({
    counts: {
      workspaces: workspaces.length,
      documents: documents.length,
      readyDocuments: documents.filter((doc) => doc.status === 'ready').length,
      runs: runs.length
    },
    recentRuns: runs.slice(0, 8)
  });
}
