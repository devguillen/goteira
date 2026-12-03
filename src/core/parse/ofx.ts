import { parseDate } from '../dates';
import { parseAmount } from '../money';
import type { ParsedStatement, Transaction } from '../types';

/**
 * OFX é o formato "Money" que quase todo banco brasileiro exporta. Existem
 * dois sabores: o 1.x, que é SGML e não fecha as tags de valor
 * (`<TRNAMT>-39.90` sem `</TRNAMT>`), e o 2.x, que é XML. Os blocos de
 * transação (`<STMTTRN>…</STMTTRN>`) são fechados nos dois, então lemos
 * bloco a bloco e pegamos cada campo até o próximo "<" ou quebra de linha.
 */

export function looksLikeOfx(text: string): boolean {
  const head = text.slice(0, 2000).toUpperCase();
  return head.includes('OFXHEADER') || head.includes('<OFX>') || head.includes('<?OFX');
}

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&nbsp;': ' ' };

function field(block: string, tag: string): string | undefined {
  const m = new RegExp(`<${tag}>([^<\\r\\n]*)`, 'i').exec(block);
  if (!m) return undefined;
  const value = m[1].replace(/&[a-z]+;/gi, (e) => ENTITIES[e.toLowerCase()] ?? e).trim();
  return value || undefined;
}

export function parseOfx(text: string, source: string): ParsedStatement {
  const blocks = text.match(/<STMTTRN>[\s\S]*?<\/STMTTRN>/gi) ?? [];
  const transactions: Transaction[] = [];
  const warnings: string[] = [];
  const seen = new Set<string>();
  let skipped = 0;

  blocks.forEach((block, index) => {
    const day = parseDate(field(block, 'DTPOSTED') ?? field(block, 'DTUSER') ?? '');
    const amount = parseAmount(field(block, 'TRNAMT') ?? '');
    const name = field(block, 'NAME');
    const memo = field(block, 'MEMO');
    // Uns bancos põem a descrição no NAME, outros no MEMO, outros nos dois.
    const parts = [name, memo].filter((p): p is string => !!p);
    const description = [...new Set(parts)].join(' - ');
    if (day === null || amount === null || !description) {
      skipped++;
      return;
    }
    const fitid = field(block, 'FITID');
    const id = fitid ? `${source}#${fitid}` : `${source}#${index}`;
    if (seen.has(id)) return; // alguns bancos repetem o lançamento no arquivo
    seen.add(id);
    transactions.push({ id, day, description, amount, source });
  });

  if (blocks.length === 0) warnings.push('Não encontrei lançamentos neste OFX.');
  if (skipped) warnings.push(`${skipped} lançamento(s) sem data, valor ou descrição foram ignorados.`);
  return { format: 'ofx', transactions, flipped: false, warnings };
}
