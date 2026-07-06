import { repository } from '../services/repository.js';
import { ingestDocument, saveUpload } from '../services/documentService.js';
import { httpError } from '../utils/httpError.js';

async function ownedDocument(userId, id) {
  const doc = await repository.getById('documents', id);
  if (!doc || doc.userId !== userId) throw httpError(404, 'Document not found');
  return doc;
}

export async function listDocuments(req, res) {
  res.json(await repository.getAll('documents', { userId: req.user.id, workspaceId: req.params.workspaceId }, { createdAt: -1 }));
}

export async function uploadDocument(req, res) {
  const workspace = await repository.getById('workspaces', req.params.workspaceId);
  if (!workspace || workspace.userId !== req.user.id) throw httpError(404, 'Workspace not found');
  if (!req.file) throw httpError(400, 'File is required');
  res.status(201).json(await saveUpload(req.user.id, req.params.workspaceId, req.file));
}

export async function getDocument(req, res) {
  res.json(await ownedDocument(req.user.id, req.params.id));
}

export async function reprocessDocument(req, res) {
  await ownedDocument(req.user.id, req.params.id);
  res.json(await ingestDocument(req.params.id));
}

export async function deleteDocument(req, res) {
  await ownedDocument(req.user.id, req.params.id);
  await repository.deleteWhere('document_chunks', { documentId: req.params.id, userId: req.user.id });
  await repository.deleteById('documents', req.params.id);
  res.json({ ok: true });
}
