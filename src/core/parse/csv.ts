import { parseDate, type Day } from '../dates';
import { parseAmount } from '../money';
import type { ParsedStatement, Transaction } from '../types';

/**
 * CSV de banco não tem padrão: cada um usa um separador, põe linhas de
 * cabeçalho antes da tabela, chama a coluna de valor de um jeito, e alguns
 * separam débito e crédito em duas colunas. Em vez de um leitor por banco,
 * este descobre a estrutura:
 *
 * 1. O separador é o que divide as linhas no mesmo número de colunas.
 * 2. O cabeçalho é a primeira linha que nomeia uma data e um valor.
 * 3. Cada coluna é conferida pelo conteúdo (90% das linhas precisam ter
 *    uma data de verdade para ser a coluna de data).
 * 4. Sem cabeçalho, as colunas são achadas só pelo conteúdo.
 * 5. Fatura de cartão costuma trazer compra como valor positivo: se a
 *    maioria dos valores for positiva e não houver coluna de saldo, o
 *    sinal é invertido (e a interface deixa desfazer).
 */

const DELIMITERS = [';', ',', '\t', '|'];

export function splitCsvLine(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cur += c;
    } else if (c === '"' && cur.trim() === '') {
      quoted = true;
      cur = '';
    } else if (c === delimiter) {
      out.push(cur.trim());
      cur = '';
    } else cur += c;
  }
  out.push(cur.trim());
  return out;
}

export function detectDelimiter(lines: string[]): string {
  let best = ',';
  let bestScore = -1;
  for (const d of DELIMITERS) {
    const counts = lines.slice(0, 40).map((l) => splitCsvLine(l, d).length);
    const multi = counts.filter((c) => c > 1);
    if (multi.length === 0) continue;
    // A contagem mais comum, e quantas linhas a seguem.
    const freq = new Map<number, number>();
    for (const c of multi) freq.set(c, (freq.get(c) ?? 0) + 1);
    const [cols, hits] = [...freq].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
    const score = hits * 10 + cols;
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best;
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

const DATE_HEADER = /^(data|date|dt\b|dia)/;
const DESC_HEADER = /(descri|historico|lancamento|estabelecimento|title|titulo|memo|detalhe|favorecido|nome)/;
const AMOUNT_HEADER = /^(valor|amount|quantia|montante|value)/;
const DEBIT_HEADER = /^(debito|saida|debit)/;
const CREDIT_HEADER = /^(credito|entrada|credit)/;
const BALANCE_HEADER = /^saldo|balance/;

interface Columns {
  date: number;
  /** Uma ou mais colunas ("Histórico" + "Descrição"), juntadas. */
  description: number[];
  amount?: number;
  debit?: number;
  credit?: number;
  balance?: number;
}

function share<T>(rows: string[][], col: number, test: (v: string) => T | null): number {
  const values = rows.map((r) => r[col] ?? '').filter((v) => v !== '');
  if (values.length === 0) return 0;
  return values.filter((v) => test(v) !== null).length / values.length;
}

function fromHeader(header: string[], rows: string[][]): Columns | null {
  const h = header.map(norm);
  const find = (re: RegExp, exclude?: RegExp) => h.findIndex((x) => re.test(x) && !(exclude && exclude.test(x)));
  const date = find(DATE_HEADER);
  if (date < 0 || share(rows, date, (v) => parseDate(v)) < 0.9) return null;
  const amount = find(AMOUNT_HEADER);
  const debit = find(DEBIT_HEADER);
  const credit = find(CREDIT_HEADER);
  const balance = find(BALANCE_HEADER);
  let description = h
    .map((x, i) => (DESC_HEADER.test(x) && !/identificador|id$/.test(x) ? i : -1))
    .filter((i) => i >= 0 && i !== date);
  if (description.length === 0) {
    const guess = textiest(rows, [date, amount, debit, credit, balance]);
    if (guess < 0) return null;
    description = [guess];
  }
  if (amount >= 0 && share(rows, amount, parseAmount) >= 0.9) {
    return { date, description, amount, balance: balance >= 0 ? balance : undefined };
  }
  if (debit >= 0 && credit >= 0) {
    return { date, description, debit, credit, balance: balance >= 0 ? balance : undefined };
  }
  return null;
}

/** A coluna com mais texto de verdade (não número, não data): a descrição. */
function textiest(rows: string[][], skip: number[]): number {
  const width = Math.max(...rows.map((r) => r.length));
  let best = -1;
  let bestScore = 0;
  for (let c = 0; c < width; c++) {
    if (skip.includes(c)) continue;
    const values = rows.map((r) => r[c] ?? '').filter(Boolean);
    const texty = values.filter((v) => /[a-z]{3}/i.test(v) && parseAmount(v) === null && parseDate(v) === null);
    const score = texty.length / Math.max(1, rows.length);
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return bestScore >= 0.5 ? best : -1;
}

function fromContent(rows: string[][]): Columns | null {
  const width = Math.max(...rows.map((r) => r.length));
  let date = -1;
  for (let c = 0; c < width && date < 0; c++) if (share(rows, c, (v) => parseDate(v)) >= 0.9) date = c;
  if (date < 0) return null;
  const amounts: number[] = [];
  for (let c = 0; c < width; c++) {
    if (c !== date && share(rows, c, (v) => (/[.,]\d{2}\b/.test(v) ? parseAmount(v) : null)) >= 0.9) amounts.push(c);
  }
  if (amounts.length === 0) return null;
  const description = textiest(rows, [date, ...amounts]);
  if (description < 0) return null;
  // Com duas colunas de número, a segunda costuma ser o saldo.
  return { date, description: [description], amount: amounts[0], balance: amounts[1] };
}

export function parseCsv(text: string, source: string): ParsedStatement {
  const lines = text.split(/\r\n|\n|\r/).filter((l) => l.trim() !== '');
  const delimiter = detectDelimiter(lines);
  const table = lines.map((l) => splitCsvLine(l, delimiter));
  const warnings: string[] = [];

  let columns: Columns | null = null;
  let start = 0;
  for (let i = 0; i < Math.min(table.length, 25) && !columns; i++) {
    const header = table[i].map(norm);
    if (header.some((x) => DATE_HEADER.test(x))) {
      columns = fromHeader(table[i], table.slice(i + 1).filter((r) => r.length >= table[i].length - 1));
      if (columns) start = i + 1;
    }
  }
  if (!columns) {
    const width = mostCommonWidth(table);
    const body = table.filter((r) => r.length === width);
    columns = fromContent(body);
    start = 0;
  }
  if (!columns) {
    return { format: 'csv', transactions: [], flipped: false, warnings: ['Não reconheci as colunas de data e valor deste CSV.'] };
  }

  const transactions: Transaction[] = [];
  let skipped = 0;
  for (let i = start; i < table.length; i++) {
    const row = table[i];
    const day: Day | null = parseDate(row[columns.date] ?? '');
    const parts = columns.description.map((c) => (row[c] ?? '').trim()).filter(Boolean);
    const description = [...new Set(parts)].join(' - ');
    const amount = amountOf(row, columns);
    if (day === null || amount === null || !description || /^saldo/i.test(norm(description))) {
      if (day !== null || amount !== null) skipped++;
      continue;
    }
    transactions.push({ id: `${source}#${i}`, day, description, amount, source });
  }

  // Fatura de cartão: compra positiva. Inverte para "negativo = saiu dinheiro".
  const positives = transactions.filter((t) => t.amount > 0).length;
  const flipped =
    columns.amount !== undefined &&
    columns.balance === undefined &&
    transactions.length >= 3 &&
    positives / transactions.length > 0.7;
  if (flipped) for (const t of transactions) t.amount = -t.amount;
  if (skipped) warnings.push(`${skipped} linha(s) sem data, valor ou descrição foram ignoradas.`);
  return { format: 'csv', transactions, flipped, warnings };
}

function amountOf(row: string[], columns: Columns): number | null {
  if (columns.amount !== undefined) return parseAmount(row[columns.amount] ?? '');
  const debitText = row[columns.debit as number] ?? '';
  const creditText = row[columns.credit as number] ?? '';
  if (!debitText && !creditText) return null;
  // Débito às vezes vem positivo, às vezes negativo: o que vale é a coluna.
  return (parseAmount(creditText) ?? 0) - Math.abs(parseAmount(debitText) ?? 0);
}

function mostCommonWidth(table: string[][]): number {
  const freq = new Map<number, number>();
  for (const r of table) if (r.length > 1) freq.set(r.length, (freq.get(r.length) ?? 0) + 1);
  return [...freq].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
}
