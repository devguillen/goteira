import { fromDay, parseDate, type Day } from '../dates';
import { parseAmount } from '../money';
import type { ParsedStatement, Transaction } from '../types';

/**
 * Extrato ou fatura em PDF, já transformado em linhas de texto.
 *
 * Quase toda fatura brasileira lista os lançamentos como
 * "05/11  NETFLIX.COM  39,90": data no começo, valor no fim. A data muitas
 * vezes vem sem ano; o ano sai das datas completas do documento
 * (vencimento, período), e lançamentos de dezembro numa fatura de janeiro
 * ficam no ano anterior.
 */

const DATE = String.raw`(\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|\d{1,2}\s+(?:de\s+)?[a-zç]{3}[a-zç]*\.?(?:\s+\d{4})?)`;
const AMOUNT = String.raw`(-?\s*(?:R\$\s*)?-?\s*\d{1,3}(?:\.\d{3})*,\d{2}(?:\s*[DC-])?)`;
const LINE = new RegExp(`^${DATE}\\s+(.+?)\\s+${AMOUNT}$`, 'i');
const FULL_DATE = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g;
const IGNORE = /^(saldo|total|subtotal|limite|valor (total|minimo)|pagamento minimo|encargos)/i;

export function referenceDay(text: string): Day | null {
  let latest: Day | null = null;
  for (const m of text.matchAll(FULL_DATE)) {
    const day = parseDate(`${m[1]}/${m[2]}/${m[3]}`);
    if (day !== null && (latest === null || day > latest)) latest = day;
  }
  return latest;
}

export function parseLines(lines: string[], source: string): ParsedStatement {
  const ref = referenceDay(lines.join('\n'));
  const refDate = ref !== null ? fromDay(ref) : null;
  const transactions: Transaction[] = [];

  lines.forEach((raw, index) => {
    const line = raw.replace(/\s+/g, ' ').trim();
    const m = LINE.exec(line);
    if (!m) return;
    const [, dateText, rawDescription, amountText] = m;
    const description = rawDescription.trim();
    if (IGNORE.test(description) || !/[a-z]{2}/i.test(description)) return;
    let day = parseDate(dateText, refDate?.year);
    if (day === null) return;
    // Lançamento de dezembro numa fatura de janeiro: ano anterior.
    if (refDate && !/\d{4}/.test(dateText) && fromDay(day).month > refDate.month + 1) {
      day = parseDate(dateText, refDate.year - 1);
      if (day === null) return;
    }
    const amount = parseAmount(amountText);
    if (amount === null || amount === 0) return;
    transactions.push({ id: `${source}#${index}`, day, description, amount, source });
  });

  const positives = transactions.filter((t) => t.amount > 0).length;
  const flipped = transactions.length >= 3 && positives / transactions.length > 0.7;
  if (flipped) for (const t of transactions) t.amount = -t.amount;
  const warnings = transactions.length === 0 ? ['Não encontrei lançamentos neste PDF. Se puder, exporte em OFX ou CSV.'] : [];
  return { format: 'pdf', transactions, flipped, warnings };
}
