import { formatMonthYear, type Day } from './dates';
import { formatBRL } from './money';
import { addMonths, CADENCES, type Analysis, type Series } from './recurrence';

/**
 * O que vale a pena dizer sobre as cobranças encontradas: quanto somam por
 * ano e os sinais de que tem dinheiro pingando sem você perceber.
 */

export type AlertKind = 'duplicate' | 'increase' | 'bank' | 'new' | 'overlap' | 'small';

export interface Alert {
  kind: AlertKind;
  title: string;
  detail: string;
  /** Quanto está em jogo, em centavos (por ano, ou uma vez no caso de duplicata). */
  amount: number;
  keys: string[];
}

export interface Totals {
  monthly: number;
  yearly: number;
  count: number;
}

export interface Summary {
  /** Assinaturas e tarifas: o que dá para cortar. */
  subscriptions: Totals;
  /** Contas da casa e telefone: não dá para cortar, mas entram no mês. */
  bills: Totals;
  /** Pix e transferências que se repetem (diarista, aluguel). */
  transfers: Totals;
  installments: { count: number; monthly: number; remaining: number };
  alerts: Alert[];
  /** Quantos meses o extrato cobre. */
  months: number;
}

export function isSubscription(s: Series): boolean {
  return !s.variable && !s.transfer;
}

function totals(list: Series[]): Totals {
  const active = list.filter((s) => s.active);
  return {
    monthly: active.reduce((sum, s) => sum + s.monthly, 0),
    yearly: active.reduce((sum, s) => sum + s.yearly, 0),
    count: active.length,
  };
}

/** "tarifas e seguros": só o que de fato aparece no extrato. */
function bankWhat(bank: Series[]): string {
  const ids = new Set(bank.map((s) => s.service?.id));
  const parts = [ids.has('tarifa') && 'tarifas', ids.has('anuidade') && 'anuidade', ids.has('seguro') && 'seguros'].filter(
    (p): p is string => !!p,
  );
  return joinList(parts.length ? parts : ['tarifas']);
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** "a, b e c" */
export function joinList(items: string[]): string {
  return items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} e ${items[items.length - 1]}`;
}

const pct = (from: number, to: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'percent', maximumFractionDigits: 1 }).format((to - from) / from);

export function summarize(analysis: Analysis): Summary {
  const { series, installments, start, end } = analysis;
  const months = Math.max(1, Math.round((end - start) / 30.44));
  const alerts: Alert[] = [];
  const active = series.filter((s) => s.active);

  for (const s of series) {
    for (const d of s.duplicates) {
      alerts.push({
        kind: 'duplicate',
        title: `${s.name} cobrou duas vezes em ${formatMonthYear(d.day)}`,
        detail: `Duas cobranças de ${formatBRL(d.amount)} no mesmo período. Se foi engano, dá para pedir o estorno ao serviço ou contestar com o banco.`,
        amount: d.amount,
        keys: [s.key],
      });
    }
  }

  for (const s of active) {
    const last = s.increases[s.increases.length - 1];
    if (!last) continue;
    const perYear = s.yearly - Math.round((s.yearly * last.from) / last.to);
    alerts.push({
      kind: 'increase',
      title: `${s.name} subiu ${pct(last.from, last.to)}`,
      detail: `De ${formatBRL(last.from)} para ${formatBRL(last.to)} em ${formatMonthYear(last.day)}: ${formatBRL(perYear, { round: true })} a mais por ano.`,
      amount: perYear,
      keys: [s.key],
    });
  }

  const bank = active.filter((s) => s.category === 'banco' || s.category === 'seguro');
  if (bank.length) {
    const yearly = bank.reduce((sum, s) => sum + s.yearly, 0);
    const parts = bank.map((s) => `${s.name.toLowerCase()} ${formatBRL(s.yearly, { round: true })}`);
    // A dica que mais rende: o pacote de tarifas tem alternativa gratuita garantida por regra do Banco Central.
    const tip = (bank.find((s) => s.service?.id === 'tarifa') ?? bank[0]).service?.tip ?? '';
    alerts.push({
      kind: 'bank',
      title: `${formatBRL(yearly, { round: true })} por ano em ${bankWhat(bank)} do banco`,
      detail: `${capitalize(joinList(parts))}. ${tip}`.trim(),
      amount: yearly,
      keys: bank.map((s) => s.key),
    });
  }

  // Assinatura que começou nos últimos meses de um extrato longo: teste grátis que virou pago?
  for (const s of active.filter(isSubscription)) {
    const isNew = s.periodDays <= 31 && end - s.first <= 100 && s.first - start >= 120;
    if (!isNew) continue;
    alerts.push({
      kind: 'new',
      title: `${s.name} começou a cobrar em ${formatMonthYear(s.first)}`,
      detail: `É uma cobrança nova. Se veio de um teste grátis que você esqueceu, cancelar agora evita ${formatBRL(s.yearly, { round: true })} no ano.`,
      amount: s.yearly,
      keys: [s.key],
    });
  }

  const video = active.filter((s) => s.category === 'video');
  if (video.length >= 3) {
    const yearly = video.reduce((sum, s) => sum + s.yearly, 0);
    alerts.push({
      kind: 'overlap',
      title: `${video.length} streamings de vídeo ao mesmo tempo`,
      detail: `${joinList(video.map((s) => s.name))}: ${formatBRL(yearly, { round: true })} por ano. Muita gente reveza: assina um por mês, maratona e troca.`,
      amount: yearly,
      keys: video.map((s) => s.key),
    });
  }

  // Só o que cobra todo mês: uma anuidade de R$ 166,80 não é "pequena" só porque dá R$ 13,90 por mês.
  const small = active.filter((s) => isSubscription(s) && s.cadence === 'mensal' && s.monthly < 1500);
  if (small.length >= 3) {
    const yearly = small.reduce((sum, s) => sum + s.yearly, 0);
    alerts.push({
      kind: 'small',
      title: `${small.length} cobranças pequenas somam ${formatBRL(yearly, { round: true })} por ano`,
      detail: `Menos de R$ 15 por mês cada uma, o tipo que ninguém repara na fatura: ${joinList(small.map((s) => s.name))}.`,
      amount: yearly,
      keys: small.map((s) => s.key),
    });
  }

  const order: AlertKind[] = ['duplicate', 'new', 'increase', 'bank', 'overlap', 'small'];
  alerts.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || b.amount - a.amount);

  return {
    subscriptions: totals(series.filter(isSubscription)),
    bills: totals(series.filter((s) => s.variable)),
    transfers: totals(series.filter((s) => s.transfer)),
    installments: {
      count: installments.length,
      monthly: installments.reduce((sum, i) => sum + i.amount, 0),
      remaining: installments.reduce((sum, i) => sum + i.remaining, 0),
    },
    alerts,
    months,
  };
}

/** Cobranças previstas a partir de um dia, em ordem. */
export function upcoming(series: Series[], from: Day, days = 31): { series: Series; day: Day }[] {
  return series
    .filter((s): s is Series & { next: Day } => s.active && s.next !== null)
    .map((s) => {
      const months = CADENCES.find((c) => c.id === s.cadence)?.months;
      let day = s.next;
      // Se o extrato é antigo, projeta para frente até passar de "from".
      for (let guard = 0; day < from && guard < 400; guard++) day = months ? addMonths(day, months) : Math.round(day + s.periodDays);
      return { series: s, day };
    })
    .filter((x) => x.day - from <= days)
    .sort((a, b) => a.day - b.day);
}
