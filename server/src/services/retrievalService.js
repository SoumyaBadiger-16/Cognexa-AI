import { repository } from './repository.js';
import { embed } from './ollamaService.js';
import { normalizeDocumentPolicy } from './guardrailService.js';

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'by', 'can', 'could',
  'did', 'do', 'does', 'during', 'for', 'from', 'had', 'has', 'have', 'how', 'i', 'if',
  'in', 'into', 'is', 'it', 'its', 'may', 'me', 'more', 'most', 'must', 'my',
  'no', 'not', 'of', 'often', 'on', 'or', 'our', 'out', 'over', 'should', 'so', 'some',
  'such', 'than', 'that', 'the', 'their', 'them', 'then', 'there', 'these',
  'they', 'this', 'those', 'to', 'too', 'under', 'up', 'was', 'we', 'were',
  'what', 'when', 'where', 'which', 'who', 'why', 'will', 'with', 'would', 'you', 'your'
]);

const SYNONYMS = {
  sev: ['severity'],
  outage: ['incident', 'incidents'],
  outages: ['incident', 'incidents'],
  pto: ['paid', 'time', 'off'],
  parents: ['caregivers', 'parental'],
  parent: ['caregiver', 'parental'],
  adopted: ['adoption'],
  adopting: ['adoption'],
  allocated: ['receives', 'stipend'],
  open: ['filed', 'requests'],
  salary: ['compensation'],
  wfh: ['remote', 'remotely']
};

function cosine(a = [], b = []) {
  if (!a.length || !b.length) return 0;
  let dot = 0; let aa = 0; let bb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i += 1) {
    dot += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i];
  }
  return dot / (Math.sqrt(aa) * Math.sqrt(bb) || 1);
}

function stem(word = '') {
  if (word.length > 4 && word.endsWith('ies')) return `${word.slice(0, -3)}y`;
  if (word.length > 4 && word.endsWith('ing')) return word.slice(0, -3);
  if (word.length > 3 && word.endsWith('ed')) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

function tokenize(text = '') {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9.%$]+/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^[.$]+|[.$]+$/g, ''))
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

export function lexicalScore(query, text) {
  const queryTerms = Array.from(new Set(tokenize(query)));
  if (!queryTerms.length) return 0;
  const lower = String(text || '').toLowerCase();
  const rawTerms = tokenize(text);
  const textTerms = new Set(rawTerms);
  const stemmedTextTerms = new Set(rawTerms.map(stem));

  let matched = 0;
  let exactMatches = 0;
  for (const term of queryTerms) {
    const s = stem(term);
    if (textTerms.has(term) || stemmedTextTerms.has(s)) {
      matched += 1;
      exactMatches += 1;
    } else if (SYNONYMS[term]?.some((syn) => textTerms.has(syn) || stemmedTextTerms.has(stem(syn)))) {
      matched += 0.85;
      exactMatches += 1;
    }
  }

  const coverage = matched / queryTerms.length;
  const normalizedQuery = queryTerms.join(' ');
  const phraseBoost = normalizedQuery.length > 5 && lower.includes(normalizedQuery) ? 0.15 : 0;
  const score = Math.min(1, Number((coverage + phraseBoost).toFixed(3)));
  return exactMatches === 0 || (queryTerms.length >= 4 && exactMatches < 2 && coverage < 0.35) ? 0 : score;
}

export async function retrieveGuardedChunks(userId, workspaceId, query, documentIds = [], topK = 5, { minScore = 0.25 } = {}) {
  const filter = { userId, workspaceId };
  let chunks = await repository.getAll('document_chunks', filter);
  if (documentIds.length) chunks = chunks.filter((chunk) => documentIds.includes(chunk.documentId));

  const documents = await repository.getAll('documents', { userId, workspaceId });
  const docMap = new Map(documents.map((doc) => [doc.id || String(doc._id), doc]));

  const lockedDocuments = [];
  const strictDocuments = [];
  const accessibleChunks = [];

  for (const chunk of chunks) {
    const doc = docMap.get(chunk.documentId);
    const policy = normalizeDocumentPolicy(doc?.guardrailPolicy);
    if (policy.protectionLevel === 'locked') {
      if (doc && !lockedDocuments.some((d) => d.id === (doc.id || String(doc._id)))) {
        lockedDocuments.push({ id: doc.id || String(doc._id), name: doc.originalName });
      }
      continue;
    }
    if (policy.protectionLevel === 'strict' && doc && !strictDocuments.some((d) => d.id === (doc.id || String(doc._id)))) {
      strictDocuments.push({ id: doc.id || String(doc._id), name: doc.originalName });
    }
    accessibleChunks.push(chunk);
  }

  if (!accessibleChunks.length) {
    return {
      chunks: [],
      lockedDocuments,
      strictDocuments,
      documents,
      docMap
    };
  }

  const queryEmbedding = await embed(query);
  const scored = accessibleChunks.map((chunk) => {
    const hasEmbedding = queryEmbedding.length && chunk.embedding?.length;
    const rawScore = hasEmbedding
      ? Math.max(0, Number(cosine(queryEmbedding, chunk.embedding).toFixed(3)))
      : lexicalScore(query, chunk.text);
    return {
      ...chunk,
      method: hasEmbedding ? 'semantic-embedding' : 'hybrid-lexical',
      score: rawScore
    };
  });

  // Cap excerpts tighter when strict protection is active
  const effectiveTopK = strictDocuments.length ? Math.min(topK, 2) : topK;

  const selected = scored
    .filter((chunk) => chunk.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, effectiveTopK)
    .map((chunk) => {
      const doc = docMap.get(chunk.documentId);
      const policy = normalizeDocumentPolicy(doc?.guardrailPolicy);
      const snippetCap = Math.max(80, policy.maxExcerptChars || 320);
      return {
        documentId: chunk.documentId,
        documentName: doc?.originalName || 'Document',
        chunkIndex: chunk.chunkIndex,
        snippet: chunk.text.slice(0, snippetCap),
        text: chunk.text,
        score: chunk.score,
        method: chunk.method,
        protectionLevel: policy.protectionLevel
      };
    });

  return {
    chunks: selected,
    lockedDocuments,
    strictDocuments,
    documents,
    docMap
  };
}

export async function retrieveChunks(userId, workspaceId, query, documentIds = [], topK = 5, options = {}) {
  const { chunks } = await retrieveGuardedChunks(userId, workspaceId, query, documentIds, topK, options);
  return chunks;
}
