import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'zlib';
import { extractPdfTextFallback } from '../src/services/textService.js';

function encodeAscii85(buffer) {
  const out = [];
  for (let i = 0; i < buffer.length; i += 4) {
    const chunk = buffer.subarray(i, i + 4);
    if (chunk.length === 4 && chunk.readUInt32BE(0) === 0) {
      out.push('z');
      continue;
    }
    const pad = 4 - chunk.length;
    const padded = Buffer.concat([chunk, Buffer.alloc(pad)]);
    let val = padded.readUInt32BE(0);
    const chars = new Array(5);
    for (let j = 4; j >= 0; j -= 1) {
      chars[j] = String.fromCharCode((val % 85) + 33);
      val = Math.floor(val / 85);
    }
    out.push(chars.slice(0, 5 - pad).join(''));
  }
  return `${out.join('')}~>`;
}

test('extractPdfTextFallback decodes ASCII85+FlateDecode streams and escaped text', () => {
  const contentStream = [
    'BT',
    '/F1 12 Tf',
    '1 0 0 1 50 700 Tm (Cognexa TrustAI \\227 Knowledge Base) Tj T*',
    '[(Employees receive ) -10 (22 days PTO per year.)] TJ T*',
    'ET'
  ].join('\n');

  const deflated = zlib.deflateSync(Buffer.from(contentStream, 'latin1'));
  const ascii85 = encodeAscii85(deflated);

  const syntheticPdf = `%PDF-1.4\n1 0 obj\n<<\n/Filter [ /ASCII85Decode /FlateDecode ] /Length ${ascii85.length}\n>>\nstream\n${ascii85}endstream\nendobj\n%%EOF\n`;
  const extracted = extractPdfTextFallback(Buffer.from(syntheticPdf, 'latin1'));

  assert.ok(extracted.includes('Cognexa TrustAI'));
  assert.ok(extracted.includes('22 days PTO per year.'));
});
