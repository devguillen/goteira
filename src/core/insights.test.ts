import { describe, expect, it } from 'vitest';
import { fromDay, toDay } from './dates';
import { summarize, upcoming } from './insights';
import { analyze } from './recurrence';
import type { Transaction } from './types';

let n = 0;
const tx = (y: number, m: number, d: number, description: string, reais: number): Transaction => ({
  id: `t${++n}`,
  day: toDay(y, m, d) as number,
  description,
  amount: -Math.round(reais * 100),
  source: 'teste',
});
const months = (description: string, reais: number | ((m: number) => number), from = 1, to = 12, day = 5) =>
  Array.from({ length: to - from + 1 }, (_, i) => tx(2026, from + i, day, description, typeof reais === 'function' ? reais(from + i) : reais));

describe('summarize', () => {
  const all = [
    ...months('NETFLIX.COM', (m) => (m < 8 ? 39.9 : 44.9)),
    ...months('DISNEY PLUS', 33.9),
    ...months('MAX.COM', 29.9),
    ...months('APPLE.COM/BILL', 4.9, 1, 12, 12),
    ...months('GOOGLE *Google One', 9.99, 1, 12, 15),
    ...months('PAG*Deezer', 11.9, 1, 12, 20),
    ...months('PARAMOUNT PLUS', 19.9, 10, 12, 2),
    ...months('TARIFA PACOTE SERVICOS', 54.9, 1, 12, 1),
    ...months('SPOTIFY', 21.9),
    tx(2026, 6, 19, 'EBANX*SPOTIFY', 21.9),
    ...months('DEB AUTOR ENEL SP', (m) => 180 + m * 3, 1, 12, 20),
    tx(2026, 12, 3, 'SALARIO', -5000),
  ];
  const summary = summarize(analyze(all));

  it('soma por ano só as assinaturas ativas, separando contas da casa', () => {
    expect(summary.subscriptions.count).toBe(9);
    const yearly = (44.9 + 33.9 + 29.9 + 4.9 + 9.99 + 11.9 + 19.9 + 54.9 + 21.9) * 12;
    expect(summary.subscriptions.yearly).toBe(Math.round(yearly * 100));
    expect(summary.bills.count).toBe(1);
    expect(summary.months).toBe(12);
  });

  it('ordena os alertas pelo que é mais urgente', () => {
    expect(summary.alerts.map((a) => a.kind)).toEqual(['duplicate', 'new', 'increase', 'bank', 'overlap', 'small']);
  });

  it('escreve os alertas em português, com valores', () => {
    const byKind = Object.fromEntries(summary.alerts.map((a) => [a.kind, a]));
    expect(byKind.duplicate.title).toBe('Spotify cobrou duas vezes em junho de 2026');
    expect(byKind.increase.title).toBe('Netflix subiu 12,5%');
    expect(byKind.increase.detail).toBe('De R$ 39,90 para R$ 44,90 em agosto de 2026: R$ 60 a mais por ano.');
    expect(byKind.new.title).toBe('Paramount+ começou a cobrar em outubro de 2026');
    expect(byKind.bank.title).toBe('R$ 659 por ano em tarifas do banco');
    expect(byKind.bank.detail).toContain('Resolução CMN 3.919');
    expect(byKind.overlap.title).toBe('4 streamings de vídeo ao mesmo tempo');
    expect(byKind.small.title).toBe('3 cobranças pequenas somam R$ 321 por ano');
  });
});

describe('cobranças pequenas', () => {
  it('não conta assinatura anual, mesmo que dê pouco por mês', () => {
    const yearly = [tx(2025, 11, 19, 'AMAZON PRIME ANUAL', 166.8), tx(2026, 11, 19, 'AMAZON PRIME ANUAL', 166.8)];
    const small = [...months('GOOGLE *Google One', 9.99), ...months('IFOOD CLUBE', 5.95), ...months('APPLE.COM/BILL', 4.9)];
    const alert = summarize(analyze([...yearly, ...small])).alerts.find((a) => a.kind === 'small');
    expect(alert?.detail).not.toContain('Amazon Prime');
    expect(alert?.title).toBe('3 cobranças pequenas somam R$ 250 por ano');
  });
});

describe('upcoming', () => {
  it('projeta a próxima cobrança para depois de hoje, mesmo com extrato antigo', () => {
    const series = analyze(months('NETFLIX.COM', 44.9, 1, 6)).series;
    const next = upcoming(series, toDay(2026, 12, 3) as number);
    expect(next.map((x) => fromDay(x.day))).toEqual([{ year: 2026, month: 12, day: 5 }]);
  });
});
