import { CATEGORY_LABEL, VARIABLE_CATEGORIES, type Category, type Service } from './catalog';
import { fromDay, toDay, type Day } from './dates';
import { parseMerchant } from './merchant';
import type { Transaction } from './types';

/**
 * Detecção de cobranças recorrentes.
 *
 * Para cada "quem cobrou", olha os intervalos entre as cobranças e procura o
 * ritmo que melhor os explica (semanal, mensal, anual…). Um mês sem cobrança
 * conta como intervalo duplo, não como quebra. O valor precisa ser estável;
 * degraus que se mantêm (um aumento de preço) são permitidos e viram alerta.
 * Contas de consumo (luz, água) passam mesmo com valor variável.
 *
 * Um estabelecimento desconhecido precisa de pelo menos 3 cobranças com
 * ritmo e valor regulares; um serviço conhecido, de 2. Assim, o restaurante
 * em que você pede todo sábado, com valores diferentes, não vira "assinatura".
 */

export type Cadence = 'semanal' | 'quinzenal' | 'mensal' | 'bimestral' | 'trimestral' | 'semestral' | 'anual';

interface CadenceRule {
  id: Cadence;
  days: number;
  tolerance: number;
  months?: number;
}

export const CADENCES: CadenceRule[] = [
  { id: 'semanal', days: 7, tolerance: 2 },
  { id: 'quinzenal', days: 14, tolerance: 3 },
  { id: 'mensal', days: 30.44, tolerance: 6, months: 1 },
  { id: 'bimestral', days: 60.88, tolerance: 8, months: 2 },
  { id: 'trimestral', days: 91.31, tolerance: 12, months: 3 },
  { id: 'semestral', days: 182.62, tolerance: 20, months: 6 },
  { id: 'anual', days: 365.25, tolerance: 25, months: 12 },
];

export const CADENCE_LABEL: Record<Cadence, string> = {
  semanal: 'toda semana',
  quinzenal: 'a cada 15 dias',
  mensal: 'todo mês',
  bimestral: 'a cada 2 meses',
  trimestral: 'a cada 3 meses',
  semestral: 'a cada 6 meses',
  anual: 'todo ano',
};

export interface Charge {
  id: string;
  day: Day;
  /** Centavos, positivo. */
  amount: number;
  description: string;
}

export interface PriceChange {
  from: number;
  to: number;
  day: Day;
}

export interface Series {
  key: string;
  name: string;
  service?: Service;
  category: Category;
  cadence: Cadence;
  periodDays: number;
  charges: Charge[];
  /** Valor atual (da última cobrança). */
  amount: number;
  /** Custo equivalente por mês e por ano, pelo valor atual. */
  monthly: number;
  yearly: number;
  first: Day;
  last: Day;
  /** Próxima cobrança prevista, se ainda está ativa. */
  next: Day | null;
  active: boolean;
  increases: PriceChange[];
  /** Cobranças a mais dentro do mesmo período (cobrou duas vezes). */
  duplicates: Charge[];
  variable: boolean;
  transfer: boolean;
  confidence: 'alta' | 'media';
}

export interface Installment {
  key: string;
  name: string;
  amount: number;
  number: number;
  total: number;
  last: Day;
  remaining: number;
  ends: Day;
}

export interface Analysis {
  series: Series[];
  installments: Installment[];
  start: Day;
  end: Day;
  /** Total que saiu da conta no período. */
  outflow: number;
  transactionCount: number;
}

/** Movimentações que não são gasto de verdade (pagar a fatura, aplicar dinheiro). */
const NOT_SPENDING =
  /PAGAMENTO (DE |DA )?FATURA|PAG\.? FATURA|FATURA (DO )?CARTAO|APLICACAO|RESGATE|\bCDB\b|POUPANCA|INVEST|SALDO|ESTORNO|TRANSFERENCIA ENTRE CONTAS|MESMA TITULARIDADE/;

export function addMonths(day: Day, months: number): Day {
  const { year, month, day: d } = fromDay(day);
  const target = year * 12 + (month - 1) + months;
  const y = Math.floor(target / 12);
  const m = (target % 12) + 1;
  // Dia 31 num mês de 30 dias cai no último dia do mês.
  for (let dd = d; dd >= 28; dd--) {
    const candidate = toDay(y, m, dd);
    if (candidate !== null) return candidate;
  }
  return toDay(y, m, Math.min(d, 28)) as Day;
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

interface Fit {
  rule: CadenceRule;
  score: number;
  /** Cobranças que seguem o ritmo. */
  kept: Charge[];
  /** Cobranças que chegaram cedo demais para o ritmo (duplicatas ou outra assinatura). */
  extras: Charge[];
}

/**
 * Encaixa as cobranças num ritmo. Uma cobrança que chega antes da hora fica
 * de fora (vira "extra") em vez de quebrar a série; um intervalo duplo
 * (um mês sem cobrança) vale 0,75. Pelo menos metade dos intervalos precisa
 * ser simples: senão "quinzenal com meses pulados" explicaria qualquer
 * assinatura mensal.
 */
function fit(events: Charge[], rule: CadenceRule): Fit {
  const kept = [events[0]];
  const extras: Charge[] = [];
  let points = 0;
  let single = 0;
  let gaps = 0;
  for (const e of events.slice(1)) {
    const gap = e.day - kept[kept.length - 1].day;
    if (gap < rule.days - rule.tolerance) {
      extras.push(e);
      continue;
    }
    gaps++;
    if (Math.abs(gap - rule.days) <= rule.tolerance) {
      points += 1;
      single++;
    } else if (Math.abs(gap - 2 * rule.days) <= 2 * rule.tolerance) points += 0.75;
    kept.push(e);
  }
  const score = gaps > 0 && single * 2 >= gaps ? points / (gaps + extras.length) : 0;
  return { rule, score, kept, extras };
}

function bestFit(events: Charge[]): Fit | null {
  let best: Fit | null = null;
  for (const rule of CADENCES) {
    const f = fit(events, rule);
    if (!best || f.score > best.score + 1e-9) best = f;
  }
  return best && best.score >= 0.7 ? best : null;
}

/** Mudanças de preço que se mantêm (degraus). Oscilação de câmbio não conta. */
function priceSteps(charges: Charge[]): { stable: boolean; increases: PriceChange[] } {
  const increases: PriceChange[] = [];
  let level = charges[0].amount;
  let steps = 0;
  let noisy = 0;
  for (let i = 1; i < charges.length; i++) {
    const a = charges[i].amount;
    const diff = (a - level) / level;
    if (Math.abs(diff) <= 0.07) continue; // mesmo preço (câmbio, arredondamento)
    const next = charges[i + 1]?.amount;
    const persists = next === undefined || Math.abs(next - a) / a <= 0.07;
    if (persists) {
      steps++;
      if (diff > 0.02) increases.push({ from: level, to: a, day: charges[i].day });
      level = a;
    } else noisy++;
  }
  return { stable: steps <= 2 && noisy <= Math.floor(charges.length * 0.15), increases };
}

export function analyze(transactions: Transaction[]): Analysis {
  const days = transactions.map((t) => t.day);
  const start = Math.min(...days);
  const end = Math.max(...days);
  const outflow = transactions.filter((t) => t.amount < 0).reduce((s, t) => s - t.amount, 0);

  const groups = new Map<string, { merchant: ReturnType<typeof parseMerchant>; charges: Charge[] }>();
  const installmentGroups = new Map<string, Installment>();

  for (const t of transactions) {
    if (t.amount >= 0) continue;
    const merchant = parseMerchant(t.description);
    if (NOT_SPENDING.test(merchant.key) || NOT_SPENDING.test(t.description.toUpperCase())) continue;
    const charge: Charge = { id: t.id, day: t.day, amount: -t.amount, description: t.description };

    if (merchant.installment) {
      const { number, total } = merchant.installment;
      const key = `${merchant.key}|${total}|${Math.round(charge.amount / 100)}`;
      const current = installmentGroups.get(key);
      if (!current || number > current.number) {
        installmentGroups.set(key, {
          key,
          name: merchant.name,
          amount: charge.amount,
          number,
          total,
          last: t.day,
          remaining: (total - number) * charge.amount,
          ends: addMonths(t.day, total - number),
        });
      }
      continue;
    }

    const group = groups.get(merchant.key) ?? { merchant, charges: [] };
    group.charges.push(charge);
    groups.set(merchant.key, group);
  }

  const series: Series[] = [];
  for (const [key, { merchant, charges }] of groups) series.push(...detectGroup(key, merchant, charges, end));
  series.sort((a, b) => Number(b.active) - Number(a.active) || b.yearly - a.yearly);

  const installments = [...installmentGroups.values()]
    .filter((i) => i.number < i.total && i.ends >= end)
    .sort((a, b) => b.remaining - a.remaining);

  return { series, installments, start, end, outflow, transactionCount: transactions.length };
}

/**
 * Um mesmo "quem cobrou" pode ter mais de uma assinatura (a Apple cobra o
 * iCloud e o Apple Music separados, às vezes no mesmo dia). Se as cobranças
 * não formam uma série só, separamos por faixa de valor e tentamos de novo.
 */
function detectGroup(key: string, merchant: ReturnType<typeof parseMerchant>, all: Charge[], end: Day): Series[] {
  const charges = [...all].sort((a, b) => a.day - b.day);
  const whole = detectSeries(key, merchant, charges, end);
  if (whole && whole.strays === 0) return [whole.series];
  if (merchant.service && VARIABLE_CATEGORIES.includes(merchant.service.category)) return whole ? [whole.series] : [];

  const byAmount = [...charges].sort((a, b) => a.amount - b.amount);
  const clusters: Charge[][] = [];
  for (const c of byAmount) {
    const current = clusters[clusters.length - 1];
    if (current && c.amount <= current[current.length - 1].amount * 1.1) current.push(c);
    else clusters.push([c]);
  }
  if (clusters.length < 2) return whole ? [whole.series] : [];
  const parts = clusters
    .map((c, i) => detectSeries(`${key}#${i}`, merchant, c.sort((a, b) => a.day - b.day), end))
    .filter((p) => p !== null)
    .map((p) => p.series);
  return parts.length ? parts : whole ? [whole.series] : [];
}

function detectSeries(
  key: string,
  merchant: ReturnType<typeof parseMerchant>,
  charges: Charge[],
  end: Day,
): { series: Series; strays: number } | null {
  if (charges.length < 2) return null;
  const category: Category = merchant.service?.category ?? (merchant.transfer ? 'pix' : 'outros');
  const variable = VARIABLE_CATEGORIES.includes(category);
  const known = !!merchant.service;

  const found = bestFit(charges);
  if (!found) return null;
  if (found.kept.length < (known ? 2 : 3)) return null;
  if (!known && found.score < 0.75) return null;

  const regular = found.kept;
  // Extra com o mesmo valor de uma cobrança vizinha: cobrou duas vezes.
  const duplicates = found.extras.filter((e) =>
    regular.some((r) => Math.abs(r.day - e.day) <= found.rule.days / 2 && Math.abs(r.amount - e.amount) / r.amount <= 0.1),
  );
  const strays = found.extras.length - duplicates.length;

  const { stable, increases } = priceSteps(regular);
  if (!variable && !stable) return null;

  const last = regular[regular.length - 1];
  const rule = found.rule;
  const active = end - last.day <= rule.days * 1.5 + 3;
  const amount = variable ? Math.round(median(regular.slice(-3).map((c) => c.amount))) : last.amount;
  const monthly = rule.months ? Math.round(amount / rule.months) : Math.round((amount * 30.44) / rule.days);
  const yearly = rule.months ? Math.round((amount * 12) / rule.months) : Math.round((amount * 365.25) / rule.days);
  const next = active ? (rule.months ? addMonths(last.day, rule.months) : last.day + Math.round(rule.days)) : null;

  return {
    strays,
    series: {
      key,
      name: merchant.name,
      service: merchant.service,
      category,
      cadence: rule.id,
      periodDays: rule.days,
      charges,
      amount,
      monthly,
      yearly,
      first: charges[0].day,
      last: last.day,
      next,
      active,
      increases: variable ? [] : increases,
      duplicates,
      variable,
      transfer: merchant.transfer,
      confidence: regular.length >= 3 && found.score === 1 ? 'alta' : 'media',
    },
  };
}

export function categoryLabel(category: Category): string {
  return CATEGORY_LABEL[category];
}
