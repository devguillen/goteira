import { describe, expect, it } from 'vitest';
import { fromDay, toDay } from './dates';
import { addMonths, analyze } from './recurrence';
import type { Transaction } from './types';

let n = 0;
const tx = (y: number, m: number, d: number, description: string, reais: number): Transaction => ({
  id: `t${++n}`,
  day: toDay(y, m, d) as number,
  description,
  amount: Math.round(reais * 100),
  source: 'teste',
});

/** Uma cobrança por mês, no mesmo dia, de jan a dez de 2026 (ou parte). */
function monthly(description: string, reais: number | ((month: number) => number), months = 12, day = 5, skip: number[] = []) {
  const list: Transaction[] = [];
  for (let m = 1; m <= months; m++) {
    if (skip.includes(m)) continue;
    list.push(tx(2026, m, day, description, -(typeof reais === 'function' ? reais(m) : reais)));
  }
  return list;
}

const noise = [
  tx(2026, 3, 2, 'IFD*RESTAURANTE BOM SABOR', -54.3),
  tx(2026, 3, 9, 'IFD*RESTAURANTE BOM SABOR', -71.8),
  tx(2026, 3, 16, 'IFD*RESTAURANTE BOM SABOR', -38.9),
  tx(2026, 3, 23, 'IFD*RESTAURANTE BOM SABOR', -88.0),
  tx(2026, 4, 1, 'UBER *TRIP', -23.4),
  tx(2026, 5, 1, 'UBER *TRIP', -31.9),
  tx(2026, 6, 1, 'UBER *TRIP', -18.2),
  tx(2026, 7, 1, 'UBER *TRIP', -44.0),
  tx(2026, 6, 10, 'SALARIO EMPRESA', 5000),
];

describe('analyze', () => {
  it('acha uma assinatura mensal, calcula o custo anual e prevê a próxima cobrança', () => {
    const a = analyze([...monthly('PG *NETFLIX.COM', 44.9), ...noise]);
    expect(a.series).toHaveLength(1);
    const s = a.series[0];
    expect(s).toMatchObject({ name: 'Netflix', cadence: 'mensal', amount: 4490, active: true, confidence: 'alta' });
    expect(s.yearly).toBe(53880);
    expect(fromDay(s.next as number)).toEqual({ year: 2027, month: 1, day: 5 });
  });

  it('não confunde pedidos de restaurante e corridas com valores diferentes com assinatura', () => {
    expect(analyze(noise).series).toEqual([]);
  });

  it('detecta aumento de preço que se mantém', () => {
    const a = analyze(monthly('NETFLIX.COM', (m) => (m < 8 ? 39.9 : 44.9)));
    expect(a.series[0].increases).toEqual([{ from: 3990, to: 4490, day: toDay(2026, 8, 5) }]);
  });

  it('oscilação de câmbio (serviço cobrado em dólar) não vira aumento', () => {
    const fx = [109.4, 112.1, 108.7, 111.9, 110.3, 113.0];
    const a = analyze(monthly('OPENAI *CHATGPT SUBSCR', (m) => fx[m - 1], 6));
    expect(a.series[0].increases).toEqual([]);
    expect(a.series[0].name).toBe('ChatGPT');
  });

  it('um mês sem cobrança não quebra a série', () => {
    const a = analyze(monthly('PAG*ACADEMIA DO BAIRRO', 99.9, 12, 10, [4]));
    expect(a.series[0]).toMatchObject({ name: 'Academia do Bairro', cadence: 'mensal' });
  });

  it('estabelecimento desconhecido precisa de 3 cobranças; serviço conhecido, de 2', () => {
    expect(analyze(monthly('PAG*ACADEMIA DO BAIRRO', 99.9, 2)).series).toEqual([]);
    expect(analyze(monthly('SPOTIFY', 21.9, 2)).series).toHaveLength(1);
  });

  it('cobrança em dobro no mesmo mês vira alerta', () => {
    const a = analyze([...monthly('SPOTIFY', 21.9, 6), tx(2026, 4, 18, 'EBANX*SPOTIFY', -21.9)]);
    expect(a.series[0].duplicates.map((d) => fromDay(d.day).month)).toEqual([4]);
  });

  it('assinatura que parou de cobrar fica como encerrada, sem próxima cobrança', () => {
    const a = analyze([...monthly('DISNEY PLUS', 33.9, 6), ...monthly('SPOTIFY', 21.9, 12)]);
    const disney = a.series.find((s) => s.name === 'Disney+');
    expect(disney).toMatchObject({ active: false, next: null });
  });

  it('semanal e anual', () => {
    const weekly = Array.from({ length: 8 }, (_, i) => {
      const t = tx(2026, 3, 2, 'Pix enviado - Maria Diarista', -150);
      return { ...t, day: t.day + i * 7 };
    });
    const yearly = [tx(2025, 3, 15, 'KASPERSKY ANTIVIRUS', -149.9), tx(2026, 3, 14, 'KASPERSKY ANTIVIRUS', -149.9)];
    const fill = monthly('SPOTIFY', 21.9, 12);
    const a = analyze([...weekly, ...yearly, ...fill]);
    expect(a.series.find((s) => s.name === 'Maria Diarista')).toMatchObject({ cadence: 'semanal', transfer: true, category: 'pix' });
    // Desconhecido com só 2 cobranças: não entra (precisa de 3)…
    expect(a.series.find((s) => s.name.startsWith('Kaspersky'))).toBeUndefined();
  });

  it('conta de luz entra mesmo com valor variando, pelo valor típico', () => {
    const luz = [187.4, 201.9, 176.3, 240.1, 198.7, 210.4];
    const a = analyze(monthly('DEB AUTOR ENEL SP', (m) => luz[m - 1], 6, 20));
    expect(a.series[0]).toMatchObject({ name: 'Conta de luz', category: 'casa', variable: true, increases: [] });
  });

  it('parcelas ficam separadas, com quanto falta pagar e quando termina', () => {
    const parcelas = [3, 4, 5].map((p, i) => tx(2026, 9 + i, 8, `MAGAZINE LUIZA ${String(p).padStart(2, '0')}/10`, -189.9));
    const a = analyze([...parcelas, ...monthly('SPOTIFY', 21.9, 11)]);
    expect(a.series.map((s) => s.name)).toEqual(['Spotify']);
    expect(a.installments[0]).toMatchObject({ name: 'Magazine Luiza', number: 5, total: 10, remaining: 5 * 18990 });
    expect(fromDay(a.installments[0].ends)).toMatchObject({ year: 2027, month: 4 });
  });

  it('pagamento de fatura e aplicação não são gastos recorrentes', () => {
    const a = analyze([...monthly('PAGAMENTO DE FATURA', 1500), ...monthly('APLICACAO CDB', 500)]);
    expect(a.series).toEqual([]);
  });
});

describe('addMonths', () => {
  it('dia 31 cai no último dia de meses mais curtos', () => {
    expect(fromDay(addMonths(toDay(2026, 1, 31) as number, 1))).toEqual({ year: 2026, month: 2, day: 28 });
    expect(fromDay(addMonths(toDay(2026, 12, 5) as number, 1))).toEqual({ year: 2027, month: 1, day: 5 });
  });
});

describe('mais de uma assinatura no mesmo lugar', () => {
  it('Apple cobrando iCloud e Apple Music separados vira duas séries', () => {
    const a = analyze([...monthly('APPLE.COM/BILL', 4.9, 8, 12), ...monthly('APPLE.COM/BILL', 21.9, 8, 12)]);
    expect(a.series.map((s) => s.amount).sort((x, y) => x - y)).toEqual([490, 2190]);
    expect(a.series.every((s) => s.duplicates.length === 0)).toBe(true);
  });
});
