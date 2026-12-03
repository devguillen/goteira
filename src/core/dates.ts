/**
 * Datas como número de dias desde 1970-01-01, sem fuso horário. Um extrato
 * só tem dia, e usar Date com hora faz o dia "pular" dependendo do fuso.
 */

export type Day = number;

const MS_PER_DAY = 86_400_000;

export function toDay(year: number, month: number, day: number): Day | null {
  if (!Number.isInteger(year) || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null; // 31/02
  return Math.round(ms / MS_PER_DAY);
}

export function fromDay(day: Day): { year: number; month: number; day: number } {
  const d = new Date(day * MS_PER_DAY);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

export function todayDay(): Day {
  const now = new Date();
  return toDay(now.getFullYear(), now.getMonth() + 1, now.getDate()) as Day;
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MONTHS_EN = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

function fullYear(y: number): number {
  return y < 100 ? 2000 + y : y;
}

/**
 * Lê as datas que aparecem em extratos: "03/12/2026", "03/12/26",
 * "2026-12-03", "20261203" e "20261203120000[-3:BRT]" (OFX), "03 DEZ 2026".
 * "03/12" e "03 DEZ" (sem ano, comuns em faturas) usam `yearHint`.
 */
export function parseDate(raw: string, yearHint?: number): Day | null {
  const text = raw.trim().toLowerCase();
  // OFX: "20261203", às vezes com hora e fuso ("20261203120000[-3:BRT]").
  let m = /^(\d{4})(\d{2})(\d{2})/.exec(text);
  if (m) return toDay(+m[1], +m[2], +m[3]);
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (m) return toDay(+m[1], +m[2], +m[3]);
  m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(text);
  if (m) return toDay(fullYear(+m[3]), +m[2], +m[1]);
  m = /^(\d{1,2})[/.-](\d{1,2})$/.exec(text);
  if (m && yearHint) return toDay(yearHint, +m[2], +m[1]);
  m = /^(\d{1,2})\s*(?:de\s+)?([a-zç]{3})[a-zç]*\.?(?:\s*(?:de\s+)?(\d{2}|\d{4}))?$/.exec(text);
  if (m) {
    let month = MONTHS.indexOf(m[2]);
    if (month < 0) month = MONTHS_EN.indexOf(m[2]);
    const year = m[3] ? fullYear(+m[3]) : yearHint;
    if (month >= 0 && year) return toDay(year, month + 1, +m[1]);
  }
  return null;
}

const shortMonth = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const fullDate = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
const monthYear = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });

const asDate = (day: Day) => new Date(day * MS_PER_DAY);

/** "dez" */
export const formatMonthShort = (day: Day) => shortMonth.format(asDate(day)).replace('.', '');
/** "3 de dez." */
export const formatDayMonth = (day: Day) => longDate.format(asDate(day));
/** "03/12/2026" */
export const formatDate = (day: Day) => fullDate.format(asDate(day));
/** "dezembro de 2026" */
export const formatMonthYear = (day: Day) => monthYear.format(asDate(day));

/** Índice do mês (ano × 12 + mês), para agrupar por mês. */
export function monthIndex(day: Day): number {
  const { year, month } = fromDay(day);
  return year * 12 + (month - 1);
}
