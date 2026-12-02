import { repository } from '../services/repository.js';
import { ingestDocument, saveUpload } from '../services/documentService.js';
import { httpError } from '../utils/httpError.js';
import { normalizeDocumentPolicy } from '../services/guardrailService.js';

async function ownedDocument(userId, id) {
  const doc = await repository.getById('documents', id);
  if (!doc || doc.userId !== userId) throw httpError(404, 'Document not found');
  return doc;
}

function withPolicy(doc) {
  return {
    ...doc,
    guardrailPolicy: normalizeDocumentPolicy(doc.guardrailPolicy)
  };
}

export async function listDocuments(req, res) {
  const docs = await repository.getAll('documents', { userId: req.user.id, workspaceId: req.params.workspaceId }, { createdAt: -1 });
  res.json(docs.map(withPolicy));
}

export async function uploadDocument(req, res) {
  const workspace = await repository.getById('workspaces', req.params.workspaceId);
  if (!workspace || workspace.userId !== req.user.id) throw httpError(404, 'Workspace not found');
  if (!req.file) throw httpError(400, 'File is required');
  const doc = await saveUpload(req.user.id, req.params.workspaceId, req.file);
  res.status(201).json(withPolicy(doc));
}

export async function getDocument(req, res) {
  res.json(withPolicy(await ownedDocument(req.user.id, req.params.id)));
}

export async function updateDocumentGuardrail(req, res) {
  const doc = await ownedDocument(req.user.id, req.params.id);
  const current = normalizeDocumentPolicy(doc.guardrailPolicy);
  const body = req.body || {};
  const level = ['standard', 'strict', 'locked'].includes(body.protectionLevel)
    ? body.protectionLevel
    : current.protectionLevel;

  const presetDefaults = level === 'strict'
    ? { maskCitations: true, preventFullDump: true, maxExcerptChars: 140, groundednessThreshold: 0.8 }
    : level === 'locked'
      ? { maskCitations: true, preventFullDump: true, maxExcerptChars: 0, groundednessThreshold: 0.9 }
      : { maskCitations: false, preventFullDump: true, maxExcerptChars: 320, groundednessThreshold: 0.7 };

  const levelChanged = body.protectionLevel && body.protectionLevel !== current.protectionLevel;
  const nextPolicy = normalizeDocumentPolicy({
    ...current,
    ...(levelChanged ? presetDefaults : {}),
    ...body,
    protectionLevel: level
  });

  const updated = await repository.updateById('documents', req.params.id, { guardrailPolicy: nextPolicy });
  res.json(withPolicy(updated));
}

export async function reprocessDocument(req, res) {
  await ownedDocument(req.user.id, req.params.id);
  res.json(withPolicy(await ingestDocument(req.params.id)));
}

export async function deleteDocument(req, res) {
  await ownedDocument(req.user.id, req.params.id);
  await repository.deleteWhere('document_chunks', { documentId: req.params.id, userId: req.user.id });
  await repository.deleteById('documents', req.params.id);
  res.json({ ok: true });
}
