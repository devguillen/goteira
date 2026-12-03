import { decodeText } from '../encoding';
import type { ParsedStatement } from '../types';
import { parseCsv } from './csv';
import { looksLikeOfx, parseOfx } from './ofx';

export function isPdf(bytes: Uint8Array): boolean {
  for (let i = 0; i < Math.min(1024, bytes.length - 4); i++) {
    if (bytes[i] === 0x25 && bytes[i + 1] === 0x50 && bytes[i + 2] === 0x44 && bytes[i + 3] === 0x46) return true;
  }
  return false;
}

/** Extratos em texto (OFX ou CSV). PDF passa antes pelo pdf.js, fora daqui. */
export function parseTextStatement(bytes: Uint8Array, fileName: string): ParsedStatement {
  const text = decodeText(bytes);
  if (looksLikeOfx(text)) return parseOfx(text, fileName);
  return parseCsv(text, fileName);
}
