import { describe, expect, it } from 'vitest';
import { mergeTransactions } from './merge';
import type { Transaction } from './types';

const t = (id: string, day: number, description: string, amount: number, source: string): Transaction => ({ id, day, description, amount, source });

describe('mergeTransactions', () => {
  it('remove o que aparece em dois extratos sobrepostos', () => {
    const a = [t('a1', 10, 'NETFLIX.COM', -4490, 'out-dez.csv'), t('a2', 40, 'NETFLIX.COM', -4490, 'out-dez.csv')];
    const b = [t('b1', 40, 'Netflix.com', -4490, 'nov-jan.ofx'), t('b2', 70, 'NETFLIX.COM', -4490, 'nov-jan.ofx')];
    expect(mergeTransactions([a, b]).map((x) => x.id)).toEqual(['a1', 'a2', 'b2']);
  });

  it('mantém duas cobranças iguais no mesmo dia do mesmo arquivo', () => {
    const a = [t('a1', 10, 'SPOTIFY', -2190, 'x'), t('a2', 10, 'SPOTIFY', -2190, 'x')];
    const b = [t('b1', 10, 'SPOTIFY', -2190, 'y')];
    expect(mergeTransactions([a, b]).map((x) => x.id)).toEqual(['a1', 'a2']);
  });
});
