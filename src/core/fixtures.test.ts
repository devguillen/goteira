import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { summarize } from './insights';
import { mergeTransactions } from './merge';
import { parseTextStatement } from './parse';
import { analyze } from './recurrence';

/** Os mesmos arquivos que os testes no navegador usam (gerados por scripts/make-fixtures.mjs). */
const fixture = (name: string) => new Uint8Array(readFileSync(new URL(`../../e2e/fixtures/${name}`, import.meta.url)));

describe('extratos de exemplo dos bancos', () => {
  const nubank = parseTextStatement(fixture('nubank-conta.csv'), 'nubank-conta.csv');
  const itau = parseTextStatement(fixture('itau-extrato.ofx'), 'itau-extrato.ofx');

  it('lê o CSV do Nubank e o OFX do Itaú em Windows-1252', () => {
    expect(nubank.format).toBe('csv');
    expect(nubank.transactions).toHaveLength(6 * 15 + 1);
    expect(itau.format).toBe('ofx');
    expect(itau.transactions).toHaveLength(24);
    expect(itau.transactions.some((t) => t.description === 'ASSOCIAÇÃO DOS MORADORES')).toBe(true);
  });

  it('acha as recorrências dos dois bancos juntos', () => {
    const analysis = analyze(mergeTransactions([nubank.transactions, itau.transactions]));
    const names = analysis.series.map((s) => s.name).sort();
    expect(names).toEqual(
      [
        'Associação dos Moradores',
        'Claro',
        'Conta de água',
        'Joana Pereira',
        'Marcos A Silva',
        'Seguro',
        'Smart Fit',
        'Spotify',
        'Tarifa do pacote de serviços',
      ].sort(),
    );
    const alerts = summarize(analysis).alerts.map((a) => a.kind);
    expect(alerts).toContain('duplicate');
    expect(alerts).toContain('bank');
  });
});
