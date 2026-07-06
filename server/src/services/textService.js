import fs from 'fs/promises';
import { parse } from 'csv-parse/sync';

export function cleanText(text = '') {
  return text.replace(/\r/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

export function summarizeText(text = '') {
  const sentences = cleanText(text).split(/(?<=[.!?])\s+/).filter(Boolean);
  return sentences.slice(0, 3).join(' ').slice(0, 800) || 'No readable summary available.';
}

export function chunkText(text = '', target = 1200, overlap = 200) {
  const paragraphs = cleanText(text).split(/\n{2,}/).filter(Boolean);
  const chunks = [];
  let current = '';
  for (const paragraph of paragraphs) {
    if (`${current}\n\n${paragraph}`.length > target && current) {
      chunks.push(current.trim());
      current = current.slice(Math.max(0, current.length - overlap));
    }
    current = `${current}\n\n${paragraph}`.trim();
  }
  if (current) chunks.push(current.trim());
  return chunks.length ? chunks : [cleanText(text).slice(0, target)];
}

export async function extractText(filePath, fileType) {
  if (fileType === 'txt' || fileType === 'md') return fs.readFile(filePath, 'utf8');
  if (fileType === 'csv') {
    const raw = await fs.readFile(filePath, 'utf8');
    return parse(raw, { skip_empty_lines: true }).map((row) => row.join(' | ')).join('\n');
  }
  if (fileType === 'pdf') {
    const pdf = (await import('pdf-parse')).default;
    const buffer = await fs.readFile(filePath);
    const data = await pdf(buffer);
    return data.text;
  }
  if (fileType === 'docx') {
    const mammoth = await import('mammoth');
    const data = await mammoth.extractRawText({ path: filePath });
    return data.value;
  }
  if (fileType === 'image') {
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker('eng');
    const result = await worker.recognize(filePath);
    await worker.terminate();
    return result.data.text;
  }
  return '';
}
