import fs from 'fs/promises';
import zlib from 'zlib';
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

function decodeAscii85(str = '') {
  const endMarker = str.indexOf('~>');
  const sliced = endMarker >= 0 ? str.slice(0, endMarker) : str;
  const clean = sliced.replace(/^<~/, '').replace(/\s+/g, '');
  const out = [];
  let i = 0;
  while (i < clean.length) {
    if (clean[i] === 'z') {
      out.push(0, 0, 0, 0);
      i += 1;
      continue;
    }
    const chunk = clean.slice(i, i + 5);
    const pad = 5 - chunk.length;
    const padded = chunk + 'u'.repeat(pad);
    let val = 0;
    for (let j = 0; j < 5; j += 1) {
      val = val * 85 + (padded.charCodeAt(j) - 33);
    }
    const bytes = [
      (val >>> 24) & 0xff,
      (val >>> 16) & 0xff,
      (val >>> 8) & 0xff,
      val & 0xff
    ];
    out.push(...bytes.slice(0, 4 - pad));
    i += 5;
  }
  return Buffer.from(out);
}

function decodeAsciiHex(str = '') {
  const hex = str.replace(/[^0-9a-fA-F]/g, '');
  const padded = hex.length % 2 === 1 ? `${hex}0` : hex;
  return Buffer.from(padded, 'hex');
}

function unescapePdfLiteral(raw = '') {
  const cp1252Extras = {
    0x80: '\u20AC', 0x85: '\u2026', 0x91: '\u2018', 0x92: '\u2019',
    0x93: '\u201C', 0x94: '\u201D', 0x95: '\u2022', 0x96: '\u2013', 0x97: '\u2014'
  };
  let out = '';
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    if (ch !== '\\') {
      const code = raw.charCodeAt(i);
      out += cp1252Extras[code] || ch;
      continue;
    }
    const next = raw[i + 1];
    if (next === undefined) break;
    if (next === 'n') { out += '\n'; i += 1; }
    else if (next === 'r') { out += '\r'; i += 1; }
    else if (next === 't') { out += '\t'; i += 1; }
    else if (next === 'b') { out += '\b'; i += 1; }
    else if (next === 'f') { out += '\f'; i += 1; }
    else if (next === '(' || next === ')' || next === '\\') { out += next; i += 1; }
    else if (next === '\r' || next === '\n') {
      i += (next === '\r' && raw[i + 2] === '\n') ? 2 : 1;
    } else if (/[0-7]/.test(next)) {
      const octMatch = raw.slice(i + 1, i + 4).match(/^[0-7]{1,3}/);
      const code = parseInt(octMatch[0], 8);
      out += cp1252Extras[code] || String.fromCharCode(code);
      i += octMatch[0].length;
    } else {
      out += next;
      i += 1;
    }
  }
  return out;
}

function parsePdfLiteralsFromSection(section = '') {
  const tokens = [];
  let i = 0;
  while (i < section.length) {
    if (section[i] === '(') {
      let depth = 1;
      let j = i + 1;
      while (j < section.length && depth > 0) {
        if (section[j] === '\\') {
          j += 2;
          continue;
        }
        if (section[j] === '(') depth += 1;
        else if (section[j] === ')') depth -= 1;
        j += 1;
      }
      tokens.push(unescapePdfLiteral(section.slice(i + 1, j - 1)));
      i = j;
    } else {
      i += 1;
    }
  }
  return tokens;
}

function extractTextOperators(content = '') {
  const blocks = content.match(/BT[\s\S]*?ET/g) || [content];
  const lines = [];

  for (const block of blocks) {
    const ops = block.split(/\r?\n/);
    let currentLine = '';
    for (const op of ops) {
      if (/\b(?:Tj|TJ|'|")\s*$/.test(op.trim()) || /\((?:\\.|[^\\()])*\)/.test(op)) {
        const parts = parsePdfLiteralsFromSection(op);
        if (parts.length) {
          currentLine += parts.join('');
        }
      }
      if (/\b(?:T\*|TD|Td|Tm|'|")\b/.test(op) && currentLine.trim()) {
        lines.push(currentLine.trim());
        currentLine = '';
      }
    }
    if (currentLine.trim()) lines.push(currentLine.trim());
  }

  return lines.join('\n');
}

export function extractPdfTextFallback(buffer) {
  const raw = buffer.toString('latin1');
  const streamRegex = /<<([\s\S]*?)>>\s*stream\r?\n([\s\S]*?)endstream/g;
  const extracted = [];
  let match;

  while ((match = streamRegex.exec(raw)) !== null) {
    const dict = match[1];
    const bodyStr = match[2].replace(/\r?\n$/, '');
    let data = Buffer.from(bodyStr, 'latin1');

    try {
      if (/ASCII85Decode/i.test(dict)) {
        data = decodeAscii85(bodyStr);
      } else if (/ASCIIHexDecode/i.test(dict)) {
        data = decodeAsciiHex(bodyStr);
      }

      if (/FlateDecode/i.test(dict)) {
        try {
          data = zlib.inflateSync(data);
        } catch {
          // Some streams include trailing whitespace or raw deflate
          try {
            data = zlib.inflateRawSync(data);
          } catch {
            continue;
          }
        }
      }

      const decoded = data.toString('latin1');
      if (decoded.includes('BT') || decoded.includes('Tj') || decoded.includes('TJ')) {
        const text = extractTextOperators(decoded);
        if (text.trim()) extracted.push(text.trim());
      }
    } catch {
      // Skip non-text or image/font streams safely
    }
  }

  if (!extracted.length && raw.includes('BT')) {
    const direct = extractTextOperators(raw);
    if (direct.trim()) extracted.push(direct.trim());
  }

  return extracted.join('\n\n');
}

async function extractPdfText(filePath) {
  const pdf = (await import('pdf-parse')).default;
  const buffer = await fs.readFile(filePath);

  for (const version of ['v1.10.100', 'v2.0.550']) {
    try {
      const data = await pdf(buffer, { version });
      if (data?.text && data.text.trim().length >= 10) {
        return data.text;
      }
    } catch {
      // Fall through to newer pdf.js version or native stream parser
    }
  }

  const fallbackText = extractPdfTextFallback(buffer);
  if (fallbackText && fallbackText.trim().length >= 10) {
    return fallbackText;
  }

  throw new Error('Could not extract readable text from this PDF (it may be encrypted or image-only).');
}

export async function extractText(filePath, fileType) {
  if (fileType === 'txt' || fileType === 'md') return fs.readFile(filePath, 'utf8');
  if (fileType === 'csv') {
    const raw = await fs.readFile(filePath, 'utf8');
    return parse(raw, { skip_empty_lines: true }).map((row) => row.join(' | ')).join('\n');
  }
  if (fileType === 'pdf') {
    return extractPdfText(filePath);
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
