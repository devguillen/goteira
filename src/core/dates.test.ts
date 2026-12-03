import { describe, expect, it } from 'vitest';
import { formatDate, fromDay, monthIndex, parseDate, toDay } from './dates';

const d = (y: number, m: number, day: number) => toDay(y, m, day) as number;

describe('parseDate', () => {
  it.each([
    ['03/12/2026', d(2026, 12, 3)],
    ['3/12/26', d(2026, 12, 3)],
    ['2026-12-03', d(2026, 12, 3)],
    ['2026-12-03T10:00:00', d(2026, 12, 3)],
    ['20261203', d(2026, 12, 3)],
    ['20261203120000[-3:BRT]', d(2026, 12, 3)],
    ['03 DEZ 2026', d(2026, 12, 3)],
    ['3 de dezembro de 2026', d(2026, 12, 3)],
    ['03.12.2026', d(2026, 12, 3)],
  ])('"%s"', (text, day) => {
    expect(parseDate(text)).toBe(day);
  });

  it('sem ano usa o ano de referência', () => {
    expect(parseDate('03/12', 2026)).toBe(d(2026, 12, 3));
    expect(parseDate('15 NOV', 2026)).toBe(d(2026, 11, 15));
    expect(parseDate('03/12')).toBeNull();
  });

  it.each(['31/02/2026', '00/12/2026', 'ontem', '12/13/2026', ''])('"%s" não é data', (text) => {
    expect(parseDate(text)).toBeNull();
  });
});

describe('dias', () => {
  it('ida e volta sem fuso horário', () => {
    expect(fromDay(d(2024, 2, 29))).toEqual({ year: 2024, month: 2, day: 29 });
    expect(formatDate(d(2026, 1, 5))).toBe('05/01/2026');
  });

  it('índice de mês conta meses corridos', () => {
    expect(monthIndex(d(2026, 1, 31)) - monthIndex(d(2025, 12, 1))).toBe(1);
  });
});
