import { repository } from './repository.js';
import { embed } from './ollamaService.js';

function cosine(a = [], b = []) {
  if (!a.length || !b.length) return 0;
  let dot = 0; let aa = 0; let bb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    dot += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i];
  }
  return dot / (Math.sqrt(aa) * Math.sqrt(bb) || 1);
}

function keywordScore(query, text) {
  const words = new Set(query.toLowerCase().split(/\W+/).filter((w) => w.length > 2));
  return text.toLowerCase().split(/\W+/).filter((w) => words.has(w)).length;
}

export async function retrieveChunks(userId, workspaceId, query, documentIds = [], topK = 5) {
  const filter = { userId, workspaceId };
  let chunks = await repository.getAll('document_chunks', filter);
  if (documentIds.length) chunks = chunks.filter((chunk) => documentIds.includes(chunk.documentId));
  const queryEmbedding = await embed(query);
  const documents = await repository.getAll('documents', { userId, workspaceId });
  const names = new Map(documents.map((doc) => [doc.id || String(doc._id), doc.originalName]));
  const scored = chunks.map((chunk) => ({
    ...chunk,
    score: queryEmbedding.length && chunk.embedding?.length
      ? cosine(queryEmbedding, chunk.embedding)
      : keywordScore(query, chunk.text)
  }));
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map((chunk) => ({
      documentId: chunk.documentId,
      documentName: names.get(chunk.documentId) || 'Document',
      chunkIndex: chunk.chunkIndex,
      snippet: chunk.text.slice(0, 320),
      text: chunk.text,
      score: chunk.score
    }));
}
