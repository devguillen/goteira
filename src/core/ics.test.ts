import { describe, expect, it } from 'vitest';
import { toDay } from './dates';
import { buildIcs, escapeText, fold } from './ics';
import { analyze } from './recurrence';
import type { Transaction } from './types';

const monthly = (description: string, reais: number, day: number): Transaction[] =>
  Array.from({ length: 6 }, (_, i) => ({
    id: `${description}${i}`,
    day: toDay(2026, i + 1, day) as number,
    description,
    amount: -Math.round(reais * 100),
    source: 't',
  }));

const now = new Date('2026-12-03T04:00:00Z');

describe('buildIcs', () => {
  const [netflix] = analyze(monthly('NETFLIX.COM', 44.9, 5)).series;
  const [academia] = analyze(monthly('PAG*ACADEMIA DO BAIRRO', 99.9, 28)).series;

  it('evento recorrente com aviso dois dias antes', () => {
    const ics = buildIcs([{ series: netflix, day: toDay(2026, 12, 5) as number, cancel: false }], now);
    expect(ics).toContain('DTSTART;VALUE=DATE:20261205');
    expect(ics).toContain('RRULE:FREQ=MONTHLY\r\n');
    expect(ics).toContain('SUMMARY:Netflix cobra R$ 44\\,90');
    expect(ics).toContain('TRIGGER:-P1DT15H');
    expect(ics).toContain('DTSTAMP:20261203T040000Z');
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('para cancelar: lembrete único dois dias antes, com o link oficial', () => {
    const ics = buildIcs([{ series: netflix, day: toDay(2026, 12, 5) as number, cancel: true }], now);
    expect(ics).toContain('DTSTART;VALUE=DATE:20261203');
    expect(ics).not.toContain('RRULE');
    expect(ics).toContain('URL:https://www.netflix.com/cancelplan');
    expect(ics.replace(/\r\n /g, '')).toContain('SUMMARY:Cancelar Netflix antes de 5 de dez.');
  });

  it('dia 30 cai no último dia em meses mais curtos', () => {
    const day30 = { ...academia, amount: 9990 };
    const ics = buildIcs([{ series: day30, day: toDay(2027, 1, 30) as number, cancel: false }], now);
    expect(ics).toContain('RRULE:FREQ=MONTHLY;BYMONTHDAY=30,-1;BYSETPOS=1');
  });

  it('nenhuma linha passa de 75 bytes', () => {
    const ics = buildIcs([{ series: netflix, day: toDay(2026, 12, 5) as number, cancel: true }], now);
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});

describe('fold e escapeText', () => {
  it('quebra sem partir acento', () => {
    const folded = fold('DESCRIPTION:' + 'ã'.repeat(60));
    expect(folded.split('\r\n ').join('')).toBe('DESCRIPTION:' + 'ã'.repeat(60));
  });
  it('escapa vírgula, ponto e vírgula e quebra de linha', () => {
    expect(escapeText('a,b;c\nd\\')).toBe('a\\,b\\;c\\nd\\\\');
  });
});
