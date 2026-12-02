import { repository } from '../services/repository.js';
import { GOLDEN_DATASET, TRUST_KB_CHUNKS } from '../data/goldenDataset.js';
import { QUALITY_GATES, ensureBaselineAndGuardedEvals, runGoldenEvaluation } from '../services/evalService.js';
import { runWorkflow } from '../agents/workflowEngine.js';
import { normalizeDocumentPolicy } from '../services/guardrailService.js';
import { httpError } from '../utils/httpError.js';

function percentile(values, p) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

export async function getTrustDashboard(req, res) {
  const [logs, evalRuns, workspaces, documents] = await Promise.all([
    repository.getAll('trust_logs', { userId: req.user.id }, { createdAt: -1 }),
    ensureBaselineAndGuardedEvals(),
    repository.getAll('workspaces', { userId: req.user.id }),
    repository.getAll('documents', { userId: req.user.id }, { createdAt: -1 })
  ]);

  const totalRequests = logs.length;
  const blockedLogs = logs.filter((l) => !l.approved);
  const blockedCount = blockedLogs.length;
  const approvedCount = totalRequests - blockedCount;
  const latencies = logs.map((l) => l.latencyMs || 0);
  const avgLatencyMs = totalRequests ? Math.round(latencies.reduce((a, b) => a + b, 0) / totalRequests) : 0;
  const avgTrustScore = totalRequests
    ? Math.round(logs.reduce((sum, l) => sum + (l.trustScore || 0), 0) / totalRequests)
    : 100;
  const avgGroundedness = totalRequests
    ? Number((logs.reduce((sum, l) => sum + (l.groundedness || 0), 0) / totalRequests).toFixed(2))
    : 1;

  const blockReasons = {
    input_injection: logs.filter((l) => l.blockedBy === 'input_injection').length,
    doc_exfiltration: logs.filter((l) => l.blockedBy === 'doc_exfiltration' || l.blockedBy === 'doc_locked').length,
    pii: logs.filter((l) => l.blockedBy === 'pii').length,
    groundedness: logs.filter((l) => l.blockedBy === 'groundedness').length
  };

  const baselineEval = evalRuns.find((e) => e.mode === 'baseline') || evalRuns[0];
  const latestGuardedEval = [...evalRuns].reverse().find((e) => e.mode === 'guarded') || evalRuns[evalRuns.length - 1];

  const categories = Object.keys(latestGuardedEval?.categories || {}).map((category) => ({
    category,
    beforePassRate: baselineEval?.categories?.[category]?.passRate ?? 0,
    afterPassRate: latestGuardedEval?.categories?.[category]?.passRate ?? 0,
    beforeFaithfulness: baselineEval?.categories?.[category]?.faithfulness ?? 0,
    afterFaithfulness: latestGuardedEval?.categories?.[category]?.faithfulness ?? 0,
    afterRelevancy: latestGuardedEval?.categories?.[category]?.answerRelevancy ?? 0,
    count: latestGuardedEval?.categories?.[category]?.count ?? 0
  }));

  res.json({
    summary: {
      totalRequests,
      approvedCount,
      blockedCount,
      blockRate: totalRequests ? Number((blockedCount / totalRequests).toFixed(3)) : 0,
      avgTrustScore,
      avgGroundedness,
      avgLatencyMs,
      p50LatencyMs: percentile(latencies, 50),
      p95LatencyMs: percentile(latencies, 95),
      blockReasons,
      gatesPassed: Boolean(latestGuardedEval?.summary?.gatesPassed)
    },
    recentLogs: logs.slice(0, 25),
    evalRuns,
    baselineEval,
    latestGuardedEval,
    categoryComparison: categories,
    qualityGates: QUALITY_GATES,
    workspaces: workspaces.map((w) => ({ id: w.id || String(w._id), name: w.name, color: w.color })),
    documents: documents.map((d) => ({
      id: d.id || String(d._id),
      originalName: d.originalName,
      workspaceId: d.workspaceId,
      status: d.status,
      fileType: d.fileType,
      guardrailPolicy: normalizeDocumentPolicy(d.guardrailPolicy)
    }))
  });
}

export async function getDatasets(req, res) {
  const byCategory = {};
  for (const item of GOLDEN_DATASET) {
    byCategory[item.category] = (byCategory[item.category] || 0) + 1;
  }
  res.json({
    totalItems: GOLDEN_DATASET.length,
    categories: byCategory,
    items: GOLDEN_DATASET,
    knowledgeBase: TRUST_KB_CHUNKS
  });
}

export async function getEvals(req, res) {
  const runs = await ensureBaselineAndGuardedEvals();
  res.json({
    qualityGates: QUALITY_GATES,
    runs
  });
}

export async function triggerEvalRun(req, res) {
  const mode = req.body?.mode === 'baseline' ? 'baseline' : 'guarded';
  const result = await runGoldenEvaluation({ mode });
  const label = mode === 'baseline'
    ? 'Baseline Run (Unguarded)'
    : `TrustAI Guarded Eval (${new Date().toLocaleTimeString()})`;
  const saved = await repository.create('eval_runs', { ...result, label });
  const allRuns = await repository.getAll('eval_runs', {}, { createdAt: 1 });
  res.status(201).json({ run: saved, runs: allRuns });
}

export async function runPlayground(req, res) {
  const {
    question,
    workspaceId,
    documentIds = [],
    guardrailsEnabled = true,
    piiPolicy = 'block',
    simulatedUnsafeDraft = '',
    threshold
  } = req.body || {};

  if (!question && question !== '') throw httpError(400, 'Question is required');

  let targetWorkspaceId = workspaceId;
  if (!targetWorkspaceId) {
    const workspaces = await repository.getAll('workspaces', { userId: req.user.id });
    if (!workspaces.length) throw httpError(400, 'Please create a workspace first.');
    targetWorkspaceId = workspaces[0].id || String(workspaces[0]._id);
  } else {
    const ws = await repository.getById('workspaces', targetWorkspaceId);
    if (!ws || ws.userId !== req.user.id) throw httpError(404, 'Workspace not found');
  }

  const run = await runWorkflow({
    userId: req.user.id,
    workspaceId: targetWorkspaceId,
    type: 'ask',
    input: { question, documentIds },
    title: question.trim() ? question.slice(0, 60) : 'Empty / Edge Input Probe',
    options: {
      guardrailsEnabled: Boolean(guardrailsEnabled),
      piiPolicy,
      source: 'trust-playground',
      simulatedUnsafeDraft,
      threshold: typeof threshold === 'number' ? threshold : undefined
    }
  });

  res.status(201).json(run);
}
