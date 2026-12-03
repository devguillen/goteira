import { describe, expect, it } from 'vitest';
import { toDay } from './dates';
import { summarize } from './insights';
import { analyze } from './recurrence';
import { buildSample } from './sample';

describe('buildSample', () => {
  const end = toDay(2026, 12, 3) as number;
  const tx = buildSample(end);

  it('é determinístico e termina no dia pedido', () => {
    expect(buildSample(end)).toEqual(tx);
    expect(Math.max(...tx.map((t) => t.day))).toBeLessThanOrEqual(end);
    expect(tx.length).toBeGreaterThan(500);
  });

  it('mostra cada tipo de alerta e nenhum falso positivo do barulho', () => {
    const analysis = analyze(tx);
    const names = analysis.series.map((s) => s.name);
    for (const noise of ['Supermercado Dia', 'Carrefour', 'Uber Trip', 'Drogasil', 'Posto Shell']) expect(names).not.toContain(noise);
    expect(names).toContain('Netflix');
    expect(analysis.series.find((s) => s.name === 'Disney+')?.active).toBe(false);
    expect(analysis.installments).toHaveLength(2);
    expect(summarize(analysis).alerts.map((a) => a.kind)).toEqual(['duplicate', 'new', 'increase', 'bank', 'overlap', 'small']);
  });
});
