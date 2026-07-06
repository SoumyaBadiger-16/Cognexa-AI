import { chatJson } from '../services/ollamaService.js';
import { repository } from '../services/repository.js';
import { retrieveChunks } from '../services/retrievalService.js';

const outputShapes = {
  ask: { answer: '' },
  summarize: { summary: '', keyPoints: [] },
  compare: { overview: '', similarities: [], differences: [], documentTakeaways: [] },
  meeting_action_items: { summary: '', actionItems: [] },
  research_brief: { title: '', executiveSummary: '', themes: [], conclusion: '' }
};

function citations(chunks) {
  return chunks.map((chunk) => ({
    documentId: chunk.documentId,
    documentName: chunk.documentName,
    chunkIndex: chunk.chunkIndex,
    snippet: chunk.snippet,
    score: chunk.score
  }));
}

function fallbackOutput(type, input, chunks) {
  const text = chunks.map((chunk) => chunk.text).join('\n\n');
  const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean).slice(0, 8);
  if (type === 'ask') return { answer: sentences.slice(0, 4).join(' ') || 'No relevant document content was found.' };
  if (type === 'summarize') return { summary: sentences.slice(0, 3).join(' '), keyPoints: sentences.slice(3, 7) };
  if (type === 'compare') return {
    overview: 'Comparison generated from retrieved document excerpts.',
    similarities: sentences.slice(0, 3),
    differences: sentences.slice(3, 6),
    documentTakeaways: chunks.map((chunk) => ({ documentId: chunk.documentId, documentName: chunk.documentName, takeaway: chunk.snippet }))
  };
  if (type === 'meeting_action_items') return {
    summary: sentences.slice(0, 3).join(' '),
    actionItems: sentences.filter((line) => /\b(should|must|todo|follow up|assign|send|review|prepare)\b/i.test(line)).slice(0, 8).map((task) => ({ task, owner: 'Unassigned', priority: 'Medium', dueNote: 'Not specified' }))
  };
  return {
    title: input.topic || 'Research Brief',
    executiveSummary: sentences.slice(0, 3).join(' '),
    themes: [{ heading: 'Key Evidence', details: sentences.slice(3, 7) }],
    conclusion: sentences[7] || 'The brief is based on the available workspace documents.'
  };
}

export async function runWorkflow({ userId, workspaceId, type, input = {}, title = '' }) {
  const run = await repository.create('workflow_runs', {
    userId, workspaceId, type, status: 'queued', title: title || type, input, output: {}, citations: [], evaluation: {}, trace: []
  });
  const runId = run.id || String(run._id);
  const trace = [];
  const pushTrace = async (stage, data) => {
    trace.push({ stage, at: new Date().toISOString(), data });
    await repository.updateById('workflow_runs', runId, { trace });
  };
  try {
    await repository.updateById('workflow_runs', runId, { status: 'running' });
    const planFallback = { task: type, retrievalQuery: input.question || input.prompt || input.topic || type, documentIds: input.documentIds || [] };
    const plan = await chatJson(`Return JSON plan for ${type}: ${JSON.stringify(input)}`, planFallback);
    await pushTrace('Planner', plan);
    const chunks = await retrieveChunks(userId, workspaceId, plan.retrievalQuery || planFallback.retrievalQuery, plan.documentIds || []);
    await pushTrace('Retriever', { count: chunks.length });
    const raw = await chatJson(`Return JSON for ${type} using shape ${JSON.stringify(outputShapes[type])}. Evidence: ${chunks.map((c) => c.text).join('\n')}. Input: ${JSON.stringify(input)}`, fallbackOutput(type, input, chunks));
    await pushTrace('Task', { complete: true });
    const output = await chatJson(`Normalize this JSON to shape ${JSON.stringify(outputShapes[type])}: ${JSON.stringify(raw)}`, raw);
    await pushTrace('Writer', { keys: Object.keys(output || {}) });
    const evaluation = await chatJson(`Evaluate confidence as JSON: ${JSON.stringify(output)}`, { note: chunks.length ? 'Grounded in retrieved chunks.' : 'No supporting chunks found.', confidence: chunks.length ? 'medium' : 'low' });
    await pushTrace('Evaluator', evaluation);
    return repository.updateById('workflow_runs', runId, { status: 'completed', output, citations: citations(chunks), evaluation, trace });
  } catch (error) {
    await repository.updateById('workflow_runs', runId, { status: 'failed', evaluation: { note: error.message, confidence: 'low' }, trace });
    throw error;
  }
}
