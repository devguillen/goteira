import { fromDay, toDay, type Day } from './dates';
import { addMonths } from './recurrence';
import type { Transaction } from './types';

/**
 * Extrato de exemplo: 13 meses de uma pessoa fictícia, com o que costuma
 * aparecer num extrato de verdade. Mercado, iFood e Uber em valores
 * diferentes (não são assinatura), e no meio deles as goteiras: streaming
 * demais, Netflix que subiu, Spotify cobrado duas vezes, Disney+ cancelado,
 * Paramount+ que começou depois de um teste grátis, tarifa de pacote,
 * anuidade e seguro do cartão.
 *
 * É determinístico (mesma semente, mesmo extrato) para os testes e para
 * que a demonstração mostre sempre o mesmo resultado.
 */

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Recurring {
  description: string | ((k: number) => string);
  reais: number | ((k: number, random: () => number) => number);
  day: number;
  from?: number;
  to?: number;
}

const MONTHS = 13;

const RECURRING: Recurring[] = [
  { description: 'PG *NETFLIX.COM SAO PAULO BR', reais: (k) => (k < 8 ? 39.9 : 44.9), day: 7 },
  { description: 'SPOTIFY P2B9C0FF21', reais: 21.9, day: 12 },
  { description: 'DISNEY PLUS', reais: 33.9, day: 18, to: 6 },
  { description: 'MAX.COM', reais: 29.9, day: 22 },
  { description: 'AMAZONPRIMEBR', reais: 19.9, day: 3 },
  { description: 'GLOBOPLAY', reais: 24.9, day: 26 },
  { description: 'APPLE.COM/BILL', reais: 4.9, day: 10 },
  { description: 'APPLE.COM/BILL', reais: 21.9, day: 10, from: 2 },
  { description: 'GOOGLE *Google One', reais: 9.99, day: 15 },
  { description: 'PAG*SmartFit', reais: 129.9, day: 5 },
  { description: 'IFOOD CLUBE', reais: 5.95, day: 9 },
  { description: 'OPENAI *CHATGPT SUBSCR', reais: (_, r) => 104 + Math.round(r() * 1200) / 100, day: 20, from: 5 },
  { description: 'PARAMOUNT+', reais: 19.9, day: 2, from: 11 },
  { description: 'TARIFA PACOTE SERVICOS', reais: 54.9, day: 1 },
  { description: 'SEGURO CARTAO PROTEGIDO', reais: 9.9, day: 16 },
  { description: (k) => `ANUIDADE DIFERENCIADA ${String((k % 12) + 1).padStart(2, '0')}/12`, reais: 39, day: 16 },
  { description: 'DEB AUTOR ENEL SP', reais: (k, r) => 150 + Math.round(r() * 11000) / 100 + (k % 12 < 3 ? 40 : 0), day: 20 },
  { description: 'DEB AUTOR SABESP', reais: (_, r) => 78 + Math.round(r() * 4200) / 100, day: 24 },
  { description: 'VIVO FIBRA', reais: 109.99, day: 11 },
  { description: 'PIX ENVIADO - IMOBILIARIA BOA VISTA', reais: 2100, day: 5 },
  { description: (k) => `MAGAZINE LUIZA ${String(k - 8).padStart(2, '0')}/10`, reais: 189.9, day: 8, from: 9 },
  { description: (k) => `MERCADOLIVRE*LOJAOFICIAL ${String(k - 10).padStart(2, '0')}/06`, reais: 74.5, day: 14, from: 11 },
];

const NOISE: [string, number, number][] = [
  // descrição, mínimo, máximo (reais)
  ['SUPERMERCADO DIA', 38, 260],
  ['CARREFOUR', 90, 420],
  ['IFD*RESTAURANTE SABOR CASEIRO', 32, 95],
  ['IFD*BURGER DA ESQUINA', 41, 88],
  ['UBER *TRIP', 12, 58],
  ['UBER *TRIP', 9, 47],
  ['DROGASIL', 18, 140],
  ['POSTO SHELL', 80, 260],
  ['PADARIA PAO QUENTE', 8, 36],
  ['PG *MERCADO PAGO LOJA', 25, 180],
];

export function buildSample(end: Day): Transaction[] {
  const random = mulberry32(20261203);
  const start = addMonths(end, -MONTHS) + 1;
  const list: Transaction[] = [];
  let n = 0;
  const push = (day: Day | null, description: string, reais: number) => {
    if (day === null || day < start || day > end) return;
    list.push({ id: `exemplo#${++n}`, day, description, amount: Math.round(reais * 100), source: 'Extrato de exemplo' });
  };

  for (let k = 0; k <= MONTHS; k++) {
    const { year, month } = fromDay(addMonths(start, k));
    const on = (d: number) => toDay(year, month, Math.min(d, 28));

    push(on(5), 'TED RECEBIDA - ACME TECNOLOGIA LTDA', 7350);
    for (const r of RECURRING) {
      if (k < (r.from ?? 0) || k > (r.to ?? Infinity)) continue;
      const description = typeof r.description === 'function' ? r.description(k) : r.description;
      const reais = typeof r.reais === 'function' ? r.reais(k, random) : r.reais;
      push(on(r.day), description, -reais);
    }
    // O Spotify cobrou duas vezes no mês 9.
    if (k === 9) push(on(14), 'EBANX*SPOTIFY', -21.9);

    for (let i = 0; i < 26; i++) {
      const [description, min, max] = NOISE[Math.floor(random() * NOISE.length)];
      push(on(1 + Math.floor(random() * 28)), description, -(min + Math.round(random() * (max - min) * 100) / 100));
    }
  }

  // Diarista toda segunda-feira.
  const firstMonday = start + ((4 - (start % 7) + 7) % 7); // 1970-01-05 (dia 4) foi segunda
  for (let day = firstMonday; day <= end; day += 7) push(day, 'PIX ENVIADO - MARIA APARECIDA SOUZA', -180);

  return list.sort((a, b) => a.day - b.day);
}
