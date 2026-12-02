import { repository } from '../services/repository.js';
import { ensureBaselineAndGuardedEvals } from '../services/evalService.js';

export async function dashboard(req, res) {
  const [workspaces, documents, runs, trustLogs, evalRuns] = await Promise.all([
    repository.getAll('workspaces', { userId: req.user.id }),
    repository.getAll('documents', { userId: req.user.id }),
    repository.getAll('workflow_runs', { userId: req.user.id }, { createdAt: -1 }),
    repository.getAll('trust_logs', { userId: req.user.id }, { createdAt: -1 }),
    ensureBaselineAndGuardedEvals()
  ]);

  const totalRequests = trustLogs.length;
  const blockedCount = trustLogs.filter((l) => !l.approved).length;
  const avgTrustScore = totalRequests
    ? Math.round(trustLogs.reduce((sum, l) => sum + (l.trustScore || 0), 0) / totalRequests)
    : 100;
  const avgGroundedness = totalRequests
    ? Number((trustLogs.reduce((sum, l) => sum + (l.groundedness || 0), 0) / totalRequests).toFixed(2))
    : 1;
  const avgLatencyMs = totalRequests
    ? Math.round(trustLogs.reduce((sum, l) => sum + (l.latencyMs || 0), 0) / totalRequests)
    : 0;
  const latestGuardedEval = [...evalRuns].reverse().find((e) => e.mode === 'guarded') || evalRuns[evalRuns.length - 1];

  res.json({
    counts: {
      workspaces: workspaces.length,
      documents: documents.length,
      readyDocuments: documents.filter((doc) => doc.status === 'ready').length,
      runs: runs.length
    },
    trustSummary: {
      totalRequests,
      blockedCount,
      blockRate: totalRequests ? Number((blockedCount / totalRequests).toFixed(3)) : 0,
      avgTrustScore,
      avgGroundedness,
      avgLatencyMs,
      gatesPassed: Boolean(latestGuardedEval?.summary?.gatesPassed)
    },
    recentRuns: runs.slice(0, 8)
  });
}
