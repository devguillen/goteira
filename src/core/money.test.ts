import { describe, expect, it } from 'vitest';
import { formatBRL, parseAmount } from './money';

describe('parseAmount', () => {
  it.each([
    ['1.234,56', 123456],
    ['-1.234,56', -123456],
    ['R$ -12,90', -1290],
    ['-R$ 12,90', -1290],
    ['R$ 12,90', 1290],
    ['1234.56', 123456],
    ['-12.9', -1290],
    ['(12,90)', -1290],
    ['12,90 D', -1290],
    ['12,90 C', 1290],
    ['12,90-', -1290],
    ['1.500', 150000],
    ['0,01', 1],
    ['+39,90', 3990],
    ['44', 4400],
  ])('"%s" → %i', (text, cents) => {
    expect(parseAmount(text)).toBe(cents);
  });

  it.each(['', 'abc', '12/11', '1,2,3,4', 'R$', '12,345'])('"%s" não é valor', (text) => {
    expect(parseAmount(text)).toBeNull();
  });
});

describe('formatBRL', () => {
  it('formata em reais, com e sem centavos', () => {
    expect(formatBRL(-123456)).toBe('-R$ 1.234,56');
    expect(formatBRL(184700, { round: true })).toBe('R$ 1.847');
  });
});
