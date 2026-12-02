import { repository } from '../services/repository.js';
import { runWorkflow } from '../agents/workflowEngine.js';
import { httpError } from '../utils/httpError.js';

export async function listThreads(req, res) {
  res.json(await repository.getAll('chat_threads', { userId: req.user.id, workspaceId: req.params.workspaceId }, { createdAt: -1 }));
}

export async function listMessages(req, res) {
  res.json(await repository.getAll('chat_messages', { userId: req.user.id, workspaceId: req.params.workspaceId, threadId: req.params.threadId }, { createdAt: 1 }));
}

export async function askWorkspace(req, res) {
  const { question, threadId, documentIds = [] } = req.body;
  if (!question) throw httpError(400, 'Question is required');
  let thread = threadId ? await repository.getById('chat_threads', threadId) : null;
  if (!thread) thread = await repository.create('chat_threads', { userId: req.user.id, workspaceId: req.params.workspaceId, title: question.slice(0, 60) });
  const finalThreadId = thread.id || String(thread._id);
  await repository.create('chat_messages', { userId: req.user.id, workspaceId: req.params.workspaceId, threadId: finalThreadId, role: 'user', content: question, citations: [] });
  const run = await runWorkflow({ userId: req.user.id, workspaceId: req.params.workspaceId, type: 'ask', input: { question, threadId: finalThreadId, documentIds }, title: question });
  const message = await repository.create('chat_messages', {
    userId: req.user.id,
    workspaceId: req.params.workspaceId,
    threadId: finalThreadId,
    role: 'assistant',
    content: run.output?.answer || '',
    citations: run.citations || [],
    trust: run.trust || null
  });
  res.status(201).json({ thread, message, run });
}
