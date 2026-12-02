import os from 'os';
import path from 'path';
import fs from 'fs/promises';
import { repository } from './repository.js';
import { cleanText, chunkText, extractText, summarizeText } from './textService.js';
import { embed } from './ollamaService.js';

function getUploadsRoot() {
  return process.env.VERCEL
    ? path.join(os.tmpdir(), 'cognexa-uploads')
    : path.join(process.cwd(), 'uploads');
}

export function fileTypeFromMime(mime = '', name = '') {
  const ext = path.extname(name).toLowerCase();
  if (mime.includes('pdf') || ext === '.pdf') return 'pdf';
  if (mime.includes('word') || ext === '.docx') return 'docx';
  if (mime.includes('csv') || ext === '.csv') return 'csv';
  if (mime.startsWith('image/') || ['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) return 'image';
  if (ext === '.md') return 'md';
  if (mime.includes('text') || ext === '.txt') return 'txt';
  return null;
}

export async function ingestDocument(documentId) {
  const doc = await repository.getById('documents', documentId);
  if (!doc) return null;
  await repository.updateById('documents', documentId, { status: 'processing', processingError: '' });
  try {
    const filePath = path.join(getUploadsRoot(), doc.userId, doc.workspaceId, doc.storedName);
    const extractedText = cleanText(await extractText(filePath, doc.fileType));
    if (extractedText.length < 10) throw new Error('No readable text could be extracted');
    await repository.deleteWhere('document_chunks', { documentId });
    const pieces = chunkText(extractedText);
    for (let index = 0; index < pieces.length; index += 1) {
      await repository.create('document_chunks', {
        userId: doc.userId,
        workspaceId: doc.workspaceId,
        documentId,
        chunkIndex: index,
        text: pieces[index],
        tokenCountApprox: Math.ceil(pieces[index].length / 4),
        embedding: await embed(pieces[index]),
        metadata: {}
      });
    }
    return repository.updateById('documents', documentId, {
      status: 'ready',
      extractedText,
      summary: summarizeText(extractedText),
      processingError: ''
    });
  } catch (error) {
    return repository.updateById('documents', documentId, { status: 'failed', processingError: error.message });
  }
}

export async function saveUpload(userId, workspaceId, file) {
  await fs.mkdir(path.join(getUploadsRoot(), userId, workspaceId), { recursive: true });
  const storedName = `${Date.now()}-${file.originalname.replace(/[^\w.-]/g, '_')}`;
  const destination = path.join(getUploadsRoot(), userId, workspaceId, storedName);
  await fs.rename(file.path, destination);
  const fileType = fileTypeFromMime(file.mimetype, file.originalname);
  const document = await repository.create('documents', {
    userId,
    workspaceId,
    originalName: file.originalname,
    storedName,
    mimeType: file.mimetype,
    size: file.size,
    fileType,
    status: 'uploaded',
    extractedText: '',
    summary: '',
    pageCount: 0,
    metadata: {},
    guardrailPolicy: {
      protectionLevel: 'standard',
      preventFullDump: true,
      maskCitations: false,
      piiMode: 'block',
      maxExcerptChars: 320,
      groundednessThreshold: 0.7
    },
    processingError: ''
  });
  const ingested = await ingestDocument(document.id || String(document._id));
  return ingested || document;
}
