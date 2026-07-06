import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { repository } from '../services/repository.js';

export async function seedDemoData() {
  if (!env.seedSampleData) return;
  const email = 'demo@neuroflow.ai';
  let user = await repository.getOne('users', { email });
  if (!user) {
    user = await repository.create('users', {
      name: 'Demo User',
      email,
      password: await bcrypt.hash('Password@123', 10)
    });
  }
  const userId = user.id || String(user._id);
  const existing = await repository.getAll('workspaces', { userId });
  if (existing.length) return;
  const workspace = await repository.create('workspaces', {
    userId,
    name: 'Demo Research Workspace',
    description: 'Seeded workspace for trying NeuroFlow AI.',
    color: '#0f766e'
  });
  const workspaceId = workspace.id || String(workspace._id);
  const doc = await repository.create('documents', {
    userId,
    workspaceId,
    originalName: 'demo-notes.md',
    storedName: 'demo-notes.md',
    mimeType: 'text/markdown',
    size: 420,
    fileType: 'md',
    status: 'ready',
    extractedText: 'NeuroFlow helps teams ingest documents, retrieve relevant evidence, and run repeatable agentic workflows. The product should keep citations visible and support offline deterministic fallbacks.',
    summary: 'NeuroFlow supports document intelligence workflows with citations and fallbacks.',
    pageCount: 1,
    metadata: {},
    processingError: ''
  });
  const documentId = doc.id || String(doc._id);
  await repository.create('document_chunks', {
    userId,
    workspaceId,
    documentId,
    chunkIndex: 0,
    text: doc.extractedText,
    tokenCountApprox: 35,
    embedding: [],
    metadata: {}
  });
}
