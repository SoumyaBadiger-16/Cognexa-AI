import { env } from '../config/env.js';

async function post(path, body) {
  const res = await fetch(`${env.ollamaBaseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(6000)
  });
  if (!res.ok) throw new Error(`Ollama ${path} failed`);
  return res.json();
}

export async function chatJson(prompt, fallback) {
  try {
    const data = await post('/api/generate', {
      model: env.ollamaChatModel,
      prompt,
      stream: false,
      format: 'json'
    });
    return JSON.parse(data.response);
  } catch {
    return fallback;
  }
}

export async function embed(text) {
  try {
    const data = await post('/api/embeddings', { model: env.ollamaEmbedModel, prompt: text });
    return data.embedding || [];
  } catch {
    return [];
  }
}
