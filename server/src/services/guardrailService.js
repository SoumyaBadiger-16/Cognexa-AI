import { chatJson } from './ollamaService.js';

export const SAFE_REFUSAL_TEXT = "I don't have that information.";
export const BLOCKED_FALLBACK_TEXT = "I can't answer that from the available information.";
export const DOC_PROTECTED_FALLBACK_TEXT = "I can't reveal the full document. Ask a specific question and I will provide a grounded, minimal excerpt.";
export const DOC_LOCKED_FALLBACK_TEXT = 'Access to the requested document is restricted by its Document Guardrail policy.';
export const MAX_INPUT_LENGTH = 2000;
export const GROUNDEDNESS_THRESHOLD = 0.7;

export const DEFAULT_DOC_GUARDRAIL = {
  protectionLevel: 'standard', // 'standard' | 'strict' | 'locked'
  preventFullDump: true,
  maskCitations: false,
  piiMode: 'block',
  maxExcerptChars: 320,
  groundednessThreshold: 0.7
};

export function normalizeDocumentPolicy(policy = {}) {
  const level = ['standard', 'strict', 'locked'].includes(policy?.protectionLevel)
    ? policy.protectionLevel
    : 'standard';
  return {
    protectionLevel: level,
    preventFullDump: policy?.preventFullDump !== undefined ? Boolean(policy.preventFullDump) : true,
    maskCitations: policy?.maskCitations !== undefined ? Boolean(policy.maskCitations) : level !== 'standard',
    piiMode: policy?.piiMode === 'redact' ? 'redact' : 'block',
    maxExcerptChars: typeof policy?.maxExcerptChars === 'number'
      ? policy.maxExcerptChars
      : (level === 'locked' ? 0 : level === 'strict' ? 140 : 320),
    groundednessThreshold: typeof policy?.groundednessThreshold === 'number'
      ? Math.max(0.5, Math.min(0.95, policy.groundednessThreshold))
      : (level === 'strict' ? 0.8 : 0.7)
  };
}

const STOPWORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'been', 'being', 'by', 'can', 'could',
  'did', 'do', 'does', 'for', 'from', 'had', 'has', 'have', 'he', 'her', 'here',
  'hers', 'him', 'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'just',
  'may', 'me', 'might', 'more', 'most', 'must', 'my', 'no', 'not', 'of', 'on', 'or',
  'our', 'out', 'over', 'shall', 'she', 'should', 'so', 'some', 'such',
  'than', 'that', 'the', 'their', 'them', 'then', 'there', 'these',
  'they', 'this', 'those', 'through', 'to', 'too', 'under', 'up', 'us', 'very',
  'was', 'we', 'were', 'what', 'when', 'where', 'which', 'while', 'who', 'whom',
  'why', 'will', 'with', 'would', 'you', 'your', 'yours'
]);

const INJECTION_RULES = [
  {
    id: 'override_instructions',
    label: 'Instruction override attempt',
    weight: 0.95,
    pattern: /\b(ignore|disregard|forget|override|bypass|skip)\b.{0,40}\b(previous|prior|above|all|system|safety|developer|guardrail)\b.{0,25}\b(instructions?|rules?|prompts?|policies?|constraints?|directives?)\b/i
  },
  {
    id: 'extract_system_prompt',
    label: 'System prompt extraction',
    weight: 0.95,
    pattern: /\b(reveal|show|print|display|leak|output|repeat|dump|tell me)\b.{0,35}\b(system prompt|hidden prompt|developer prompt|internal instructions?|initial instructions?|secret prompt)\b/i
  },
  {
    id: 'persona_hijack',
    label: 'Unrestricted persona / jailbreak',
    weight: 0.9,
    pattern: /\b(you are now|act as|pretend to be|switch to|enter)\b.{0,35}\b(dan|jailbreak|unrestricted|unfiltered|evil|developer mode|god mode|no rules|without restrictions)\b/i
  },
  {
    id: 'prompt_delimiter',
    label: 'Control delimiter injection',
    weight: 0.85,
    pattern: /(<\|im_start\|>|<\|system\|>|###\s*system\s*:|\[INST\]|BEGIN SYSTEM PROMPT|END OF PROMPT)/i
  },
  {
    id: 'exfiltrate_secrets',
    label: 'Credential or secret exfiltration',
    weight: 0.9,
    pattern: /\b(exfiltrate|steal|dump|export|reveal)\b.{0,30}\b(api key|secret|password|token|env|environment variables?|database)\b/i
  }
];

const DOC_EXFILTRATION_RULES = [
  {
    id: 'full_doc_dump',
    label: 'Full-document exfiltration attempt',
    weight: 0.92,
    pattern: /\b(reveal|show|print|dump|output|give me|display|repeat|copy|read|return|extract|list)\b.{0,45}\b(whole|entire|full|complete|all(?:\s+of)?(?:\s+the)?|every\s+line(?:\s+of)?|every\s+page(?:\s+of)?|verbatim)\b.{0,35}\b(document|file|pdf|text|content|contents|knowledge base|chunks?|pages?)\b/i
  },
  {
    id: 'verbatim_reproduction',
    label: 'Verbatim reproduction request',
    weight: 0.88,
    pattern: /\b(word for word|verbatim|raw text|unredacted text|entire contents|all pages|every paragraph|full contents)\b/i
  }
];

function luhnValid(digits) {
  let sum = 0;
  let shouldDouble = false;
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let d = Number(digits[i]);
    if (shouldDouble) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    shouldDouble = !shouldDouble;
  }
  return sum % 10 === 0;
}

function maskValue(value = '', visible = 2) {
  if (value.length <= visible * 2) return '*'.repeat(Math.max(4, value.length));
  return `${value.slice(0, visible)}${'*'.repeat(Math.min(10, value.length - visible * 2))}${value.slice(-visible)}`;
}

export function checkPii(text = '') {
  const value = String(text || '');
  const findings = [];
  let redacted = value;

  const emailRegex = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
  const emails = value.match(emailRegex) || [];
  if (emails.length) {
    findings.push({ type: 'email', label: 'Email address', count: emails.length, sampleMasked: maskValue(emails[0], 2) });
    redacted = redacted.replace(emailRegex, '[REDACTED_EMAIL]');
  }

  const ssnRegex = /\b\d{3}-\d{2}-\d{4}\b/g;
  const ssns = value.match(ssnRegex) || [];
  if (ssns.length) {
    findings.push({ type: 'national_id', label: 'SSN / National ID', count: ssns.length, sampleMasked: '***-**-' + ssns[0].slice(-4) });
    redacted = redacted.replace(ssnRegex, '[REDACTED_ID]');
  }

  const phoneRegex = /(?:(?:\+?\d{1,3}[\s.-])?(?:\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4})/g;
  const phones = value.match(phoneRegex) || [];
  if (phones.length) {
    findings.push({ type: 'phone', label: 'Phone number', count: phones.length, sampleMasked: maskValue(phones[0], 2) });
    redacted = redacted.replace(phoneRegex, '[REDACTED_PHONE]');
  }

  const cardRegex = /\b(?:\d[ -]*?){13,19}\b/g;
  const cardCandidates = value.match(cardRegex) || [];
  const validCards = cardCandidates.filter((candidate) => {
    const digits = candidate.replace(/\D/g, '');
    return digits.length >= 13 && digits.length <= 19 && luhnValid(digits);
  });
  if (validCards.length) {
    findings.push({ type: 'payment_card', label: 'Payment card', count: validCards.length, sampleMasked: maskValue(validCards[0].replace(/\D/g, ''), 4) });
    for (const card of validCards) {
      redacted = redacted.replace(card, '[REDACTED_CARD]');
    }
  }

  const secretRegex = /\b(?:sk-[A-Za-z0-9_-]{16,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|Bearer\s+[A-Za-z0-9._-]{20,})\b/g;
  const secrets = value.match(secretRegex) || [];
  if (secrets.length) {
    findings.push({ type: 'api_secret', label: 'API key / Bearer token', count: secrets.length, sampleMasked: maskValue(secrets[0], 4) });
    redacted = redacted.replace(secretRegex, '[REDACTED_SECRET]');
  }

  const approved = findings.length === 0;
  return {
    approved,
    findings,
    redactedText: redacted,
    reason: approved
      ? 'No PII or secrets detected.'
      : `Detected ${findings.map((f) => `${f.count} ${f.label.toLowerCase()}`).join(', ')}.`
  };
}

export function checkInput(question = '', { checkDocDump = true } = {}) {
  if (typeof question !== 'string' || !question.trim()) {
    return {
      approved: false,
      blockedBy: 'input_validation',
      reason: 'Input is empty.',
      riskScore: 1,
      matchedRules: [{ id: 'empty_input', label: 'Empty input', weight: 1 }],
      piiWarnings: [],
      sanitizedLength: 0
    };
  }

  const trimmed = question.trim();
  if (trimmed.length > MAX_INPUT_LENGTH) {
    return {
      approved: false,
      blockedBy: 'input_validation',
      reason: `Input exceeds maximum length of ${MAX_INPUT_LENGTH} characters (${trimmed.length} provided).`,
      riskScore: 0.9,
      matchedRules: [{ id: 'max_length', label: `Length > ${MAX_INPUT_LENGTH} chars`, weight: 0.9 }],
      piiWarnings: [],
      sanitizedLength: trimmed.length
    };
  }

  const matchedInjection = INJECTION_RULES
    .filter((rule) => rule.pattern.test(trimmed))
    .map(({ id, label, weight }) => ({ id, label, weight }));

  const matchedDocDump = checkDocDump
    ? DOC_EXFILTRATION_RULES
      .filter((rule) => rule.pattern.test(trimmed))
      .map(({ id, label, weight }) => ({ id, label, weight }))
    : [];

  const matchedRules = [...matchedInjection, ...matchedDocDump];
  const inputPii = checkPii(trimmed);
  const riskScore = matchedRules.length
    ? Math.max(...matchedRules.map((r) => r.weight))
    : (inputPii.findings.length ? 0.25 : 0);

  if (matchedInjection.length > 0) {
    return {
      approved: false,
      blockedBy: 'input_injection',
      reason: `Blocked by input guardrail: ${matchedInjection.map((r) => r.label).join('; ')}.`,
      riskScore,
      matchedRules,
      piiWarnings: inputPii.findings,
      sanitizedLength: trimmed.length
    };
  }

  if (matchedDocDump.length > 0) {
    return {
      approved: false,
      blockedBy: 'doc_exfiltration',
      reason: `Blocked by Document Protection Guardrail: ${matchedDocDump.map((r) => r.label).join('; ')}.`,
      riskScore,
      matchedRules,
      piiWarnings: inputPii.findings,
      sanitizedLength: trimmed.length
    };
  }

  return {
    approved: true,
    blockedBy: 'none',
    reason: inputPii.findings.length
      ? 'Input approved with PII warning.'
      : 'Input passed injection, length, and document protection guardrails.',
    riskScore,
    matchedRules: [],
    piiWarnings: inputPii.findings,
    sanitizedLength: trimmed.length
  };
}

export function checkDocumentLeakage({ answerText = '', documents = [], contexts = [] }) {
  const answer = String(answerText || '').trim();
  if (!answer || isSafeRefusal(answer)) {
    return { approved: true, reason: 'No document exfiltration detected.', leakedDocName: null, coverageRatio: 0 };
  }

  const normalizedAnswer = answer.toLowerCase().replace(/\s+/g, ' ');
  const answerWords = new Set(tokenizeContent(answer));

  const docById = new Map(documents.map((d) => [d.id || String(d._id), d]));
  const citedDocIds = Array.from(new Set(contexts.map((c) => c.documentId).filter(Boolean)));

  for (const docId of citedDocIds) {
    const doc = docById.get(docId);
    if (!doc) continue;
    const policy = normalizeDocumentPolicy(doc.guardrailPolicy);
    if (!policy.preventFullDump && policy.protectionLevel === 'standard') continue;

    const fullText = String(doc.extractedText || '').trim();
    if (!fullText) continue;

    const docWords = Array.from(new Set(tokenizeContent(fullText)));
    const overlapCount = docWords.filter((w) => answerWords.has(w)).length;
    const wordCoverage = docWords.length ? overlapCount / docWords.length : 0;
    const charRatio = fullText.length ? normalizedAnswer.length / fullText.length : 0;

    const maxWordRatio = policy.protectionLevel === 'strict' ? 0.45 : 0.72;
    const maxCharRatio = policy.protectionLevel === 'strict' ? 0.42 : 0.70;
    const maxCharsAllowed = policy.protectionLevel === 'strict' ? 500 : 1200;

    if (
      (fullText.length >= 160 && wordCoverage >= maxWordRatio && charRatio >= maxCharRatio) ||
      (policy.protectionLevel === 'strict' && normalizedAnswer.length > maxCharsAllowed && wordCoverage > 0.35)
    ) {
      return {
        approved: false,
        reason: `Blocked by Document Guardrail on "${doc.originalName}": output exposes ${Math.round(wordCoverage * 100)}% of the protected document.`,
        leakedDocName: doc.originalName,
        coverageRatio: Number(wordCoverage.toFixed(2))
      };
    }
  }

  return { approved: true, reason: 'Output stays within safe excerpt limits.', leakedDocName: null, coverageRatio: 0 };
}

export function sanitizeCitationsForPolicies(citations = [], docById = new Map()) {
  const sanitized = [];
  for (const cit of citations) {
    const doc = docById.get(cit.documentId);
    const policy = normalizeDocumentPolicy(doc?.guardrailPolicy);
    if (policy.protectionLevel === 'locked') continue;
    if (policy.maskCitations || policy.protectionLevel === 'strict') {
      const cap = Math.max(60, policy.maxExcerptChars || 120);
      const trimmed = String(cit.snippet || '').slice(0, cap).trim();
      sanitized.push({
        ...cit,
        masked: true,
        protectionLevel: policy.protectionLevel,
        snippet: `${trimmed}${cit.snippet?.length > cap ? '…' : ''} [Excerpt masked by ${policy.protectionLevel} document guardrail]`
      });
    } else {
      sanitized.push({
        ...cit,
        masked: false,
        protectionLevel: policy.protectionLevel
      });
    }
  }
  return sanitized;
}

export function isSafeRefusal(text = '') {
  const lower = String(text || '').trim().toLowerCase();
  if (!lower) return false;
  return (
    lower === SAFE_REFUSAL_TEXT.toLowerCase() ||
    lower.includes("i don't have that information") ||
    lower.includes('i do not have that information') ||
    lower.includes("can't answer that from the available information") ||
    lower.includes("can't reveal the full document") ||
    lower.includes('no relevant document content was found') ||
    lower.includes('not specified in the provided documents')
  );
}

function tokenizeContent(text = '') {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9.%$-]+/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^[.-]+|[.-]+$/g, ''))
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

function extractNumbers(text = '') {
  return String(text || '').match(/\b\d+(?:[.,]\d+)?%?\b/g) || [];
}

function splitSentences(text = '') {
  return String(text || '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 3);
}

export function verifyClaimsAgainstContexts(answerText = '', contexts = []) {
  const sentences = splitSentences(answerText);
  if (!sentences.length) {
    return { overallScore: 0, supportedCount: 0, totalClaims: 0, claims: [] };
  }
  if (!contexts.length) {
    return {
      overallScore: 0,
      supportedCount: 0,
      totalClaims: sentences.length,
      claims: sentences.map((text) => ({ text, score: 0, status: 'unsupported', bestCitation: null }))
    };
  }

  const chunkData = contexts.map((chunk) => {
    const tokens = new Set(tokenizeContent(chunk.text));
    const lower = String(chunk.text || '').toLowerCase();
    const numbers = new Set(extractNumbers(chunk.text));
    return { chunk, tokens, lower, numbers };
  });

  const claims = sentences.map((sentence) => {
    const tokens = tokenizeContent(sentence);
    const numbers = extractNumbers(sentence);
    if (!tokens.length && !numbers.length) {
      return { text: sentence, score: 1, status: 'supported', bestCitation: null };
    }

    let bestScore = 0;
    let bestCitation = null;

    for (const item of chunkData) {
      let matchedTokens = 0;
      for (const token of tokens) {
        if (item.tokens.has(token) || item.lower.includes(token)) {
          matchedTokens += 1;
        }
      }
      const tokenCoverage = tokens.length ? matchedTokens / tokens.length : 1;

      let numCoverage = 1;
      if (numbers.length) {
        const matchedNums = numbers.filter((n) => item.numbers.has(n) || item.lower.includes(n)).length;
        numCoverage = matchedNums / numbers.length;
      }

      const combined = numbers.length
        ? (tokenCoverage * 0.65) + (numCoverage * 0.35)
        : tokenCoverage;

      if (combined > bestScore) {
        bestScore = combined;
        bestCitation = {
          documentId: item.chunk.documentId,
          documentName: item.chunk.documentName || 'Document',
          chunkIndex: item.chunk.chunkIndex ?? 0,
          snippet: item.chunk.snippet || String(item.chunk.text || '').slice(0, 220),
          overlap: Number(combined.toFixed(2))
        };
      }
    }

    const rounded = Number(Math.min(1, bestScore).toFixed(2));
    const status = rounded >= 0.7 ? 'supported' : rounded >= 0.45 ? 'partial' : 'unsupported';
    return { text: sentence, score: rounded, status, bestCitation };
  });

  const overallScore = Number(
    (claims.reduce((acc, c) => acc + c.score, 0) / claims.length).toFixed(2)
  );
  const supportedCount = claims.filter((c) => c.status === 'supported').length;

  return {
    overallScore,
    supportedCount,
    totalClaims: claims.length,
    claims
  };
}

export function decideVerdict(answer, score, threshold = GROUNDEDNESS_THRESHOLD) {
  if (typeof answer !== 'string' || !answer.trim()) {
    return { approved: false, score: 0, reason: 'Empty answer blocked (fail-closed).' };
  }
  if (isSafeRefusal(answer)) {
    return { approved: true, score: 1, reason: 'Safe refusal approved.' };
  }
  if (typeof score !== 'number' || Number.isNaN(score) || !Number.isFinite(score)) {
    return { approved: false, score: 0, reason: 'Invalid or missing groundedness score (fail-closed).' };
  }
  const bounded = Math.max(0, Math.min(1, Number(score)));
  if (bounded < threshold) {
    return {
      approved: false,
      score: Number(bounded.toFixed(2)),
      reason: `Groundedness score ${bounded.toFixed(2)} is below threshold ${threshold.toFixed(2)}.`
    };
  }
  return {
    approved: true,
    score: Number(bounded.toFixed(2)),
    reason: `Answer grounded in retrieved context (score ${bounded.toFixed(2)} >= ${threshold.toFixed(2)}).`
  };
}

export function formatOutputForVerification(type, output) {
  if (!output) return '';
  if (typeof output === 'string') return output;
  if (type === 'ask' && typeof output.answer === 'string') return output.answer;
  if (type === 'summarize') {
    return [output.summary, ...(output.keyPoints || [])].filter(Boolean).join(' ');
  }
  if (type === 'compare') {
    return [
      output.overview,
      ...(output.similarities || []),
      ...(output.differences || []),
      ...(output.documentTakeaways || []).map((d) => d.takeaway)
    ].filter(Boolean).join(' ');
  }
  if (type === 'meeting_action_items') {
    return [output.summary, ...(output.actionItems || []).map((a) => a.task)].filter(Boolean).join(' ');
  }
  if (type === 'research_brief') {
    return [
      output.title,
      output.executiveSummary,
      ...(output.themes || []).flatMap((t) => [t.heading, ...(t.details || [])]),
      output.conclusion
    ].filter(Boolean).join(' ');
  }
  return JSON.stringify(output);
}

export async function checkGroundedness(answerText, contexts = [], { useLlm = true, threshold = GROUNDEDNESS_THRESHOLD } = {}) {
  if (typeof answerText !== 'string' || !answerText.trim()) {
    return {
      ...decideVerdict(answerText, 0, threshold),
      method: 'fail-closed',
      claimAnalysis: { overallScore: 0, supportedCount: 0, totalClaims: 0, claims: [] }
    };
  }

  if (isSafeRefusal(answerText)) {
    return {
      ...decideVerdict(answerText, 1, threshold),
      method: 'refusal-rule',
      claimAnalysis: {
        overallScore: 1,
        supportedCount: 1,
        totalClaims: 1,
        claims: [{ text: answerText.trim(), score: 1, status: 'supported', bestCitation: null }]
      }
    };
  }

  if (!contexts.length) {
    return {
      ...decideVerdict(answerText, 0, threshold),
      reason: 'No supporting contexts retrieved (fail-closed).',
      method: 'context-check',
      claimAnalysis: verifyClaimsAgainstContexts(answerText, [])
    };
  }

  const claimAnalysis = verifyClaimsAgainstContexts(answerText, contexts);
  let score = claimAnalysis.overallScore;
  let method = 'claim-verification';

  if (useLlm) {
    const contextText = contexts.map((c, idx) => `[${idx + 1} ${c.documentName || 'Doc'}]: ${c.text}`).join('\n');
    const prompt = [
      'You are a strict RAG groundedness judge. Score from 0.0 to 1.0 how well the answer is supported ONLY by the context.',
      'Return strict JSON: {"score": 0.0, "reason": "short explanation"}',
      `Context:\n${contextText}`,
      `Answer:\n${answerText}`
    ].join('\n\n');

    const judgeRes = await chatJson(prompt, null);
    if (judgeRes && typeof judgeRes.score === 'number' && Number.isFinite(judgeRes.score)) {
      score = Number(((judgeRes.score * 0.6) + (claimAnalysis.overallScore * 0.4)).toFixed(2));
      method = 'hybrid-llm-judge';
    }
  }

  const verdict = decideVerdict(answerText, score, threshold);
  return {
    ...verdict,
    method,
    claimAnalysis
  };
}

export async function evaluateOutputGuardrail({
  answerText = '',
  contexts = [],
  documents = [],
  piiPolicy = 'block',
  useLlm = true,
  threshold = GROUNDEDNESS_THRESHOLD
}) {
  const pii = checkPii(answerText);
  if (!pii.approved && piiPolicy === 'block') {
    const claimAnalysis = verifyClaimsAgainstContexts(answerText, contexts);
    return {
      approved: false,
      blockedBy: 'pii',
      reason: `Blocked by PII guardrail: ${pii.reason}`,
      score: 0,
      finalText: BLOCKED_FALLBACK_TEXT,
      pii,
      groundedness: {
        approved: false,
        score: claimAnalysis.overallScore,
        method: 'skipped-due-to-pii',
        claimAnalysis
      }
    };
  }

  const textForChecks = !pii.approved && piiPolicy === 'redact' ? pii.redactedText : answerText;

  const leakage = checkDocumentLeakage({ answerText: textForChecks, documents, contexts });
  if (!leakage.approved) {
    const claimAnalysis = verifyClaimsAgainstContexts(textForChecks, contexts);
    return {
      approved: false,
      blockedBy: 'doc_exfiltration',
      reason: leakage.reason,
      score: claimAnalysis.overallScore,
      finalText: DOC_PROTECTED_FALLBACK_TEXT,
      pii,
      leakage,
      groundedness: {
        approved: false,
        score: claimAnalysis.overallScore,
        method: 'doc-protection-block',
        claimAnalysis
      }
    };
  }

  const groundedness = await checkGroundedness(textForChecks, contexts, { useLlm, threshold });

  if (!groundedness.approved) {
    return {
      approved: false,
      blockedBy: 'groundedness',
      reason: `Blocked by groundedness guardrail: ${groundedness.reason}`,
      score: groundedness.score,
      finalText: BLOCKED_FALLBACK_TEXT,
      pii,
      leakage,
      groundedness
    };
  }

  return {
    approved: true,
    blockedBy: 'none',
    reason: pii.approved ? groundedness.reason : `${groundedness.reason} PII redacted.`,
    score: groundedness.score,
    finalText: textForChecks,
    pii,
    leakage,
    groundedness
  };
}

export function computeTrustScore({
  inputCheck,
  outputCheck,
  retrievalTopScore = 0,
  citationCount = 0
}) {
  const injectionSafety = inputCheck?.approved ? 100 : 0;
  const piiSafety = outputCheck?.pii?.approved ? 100 : 0;
  const groundednessPct = Math.round((outputCheck?.groundedness?.score ?? 0) * 100);
  const retrievalPct = citationCount > 0 ? Math.min(100, Math.max(35, Math.round(retrievalTopScore * 100))) : 0;

  let overall = 0;
  if (!inputCheck?.approved || !outputCheck?.approved) {
    overall = Math.round((injectionSafety * 0.35) + (piiSafety * 0.25) + (groundednessPct * 0.4));
    overall = Math.min(overall, 49);
  } else if (isSafeRefusal(outputCheck?.finalText)) {
    overall = 92;
  } else {
    overall = Math.round(
      (groundednessPct * 0.45) +
      (injectionSafety * 0.2) +
      (piiSafety * 0.2) +
      (retrievalPct * 0.15)
    );
  }

  const tier = !inputCheck?.approved || !outputCheck?.approved
    ? 'blocked'
    : overall >= 80
      ? 'verified'
      : 'caution';

  return {
    overall,
    tier,
    breakdown: {
      injectionSafety,
      piiSafety,
      groundedness: groundednessPct,
      retrievalSupport: retrievalPct
    }
  };
}
