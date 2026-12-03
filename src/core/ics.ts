import { fromDay, formatDayMonth, type Day } from './dates';
import { formatBRL } from './money';
import type { Cadence, Series } from './recurrence';

/**
 * Arquivo de calendário (.ics, RFC 5545) que funciona no Google Agenda,
 * Apple Calendário e Outlook. Cada assinatura vira um evento de dia inteiro
 * que se repete no ritmo da cobrança, com aviso às 9h de dois dias antes.
 * As que você marcou para cancelar viram um lembrete único dois dias antes
 * da próxima cobrança, com o link para cancelar.
 */

const RRULE: Record<Cadence, string> = {
  semanal: 'FREQ=WEEKLY',
  quinzenal: 'FREQ=WEEKLY;INTERVAL=2',
  mensal: 'FREQ=MONTHLY',
  bimestral: 'FREQ=MONTHLY;INTERVAL=2',
  trimestral: 'FREQ=MONTHLY;INTERVAL=3',
  semestral: 'FREQ=MONTHLY;INTERVAL=6',
  anual: 'FREQ=YEARLY',
};

export interface CalendarItem {
  series: Series;
  /** Dia da próxima cobrança (já projetado para o futuro). */
  day: Day;
  cancel: boolean;
}

export function escapeText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Quebra linhas em 75 bytes, sem partir um caractere UTF-8 ao meio. */
export function fold(line: string): string {
  const encoder = new TextEncoder();
  const parts: string[] = [];
  let current = '';
  let size = 0;
  for (const char of line) {
    const bytes = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74; // continuação começa com um espaço
    if (size + bytes > limit) {
      parts.push(current);
      current = '';
      size = 0;
    }
    current += char;
    size += bytes;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const date = (day: Day) => {
  const { year, month, day: d } = fromDay(day);
  return `${year}${String(month).padStart(2, '0')}${String(d).padStart(2, '0')}`;
};

const stamp = (now: Date) => now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

function rrule(cadence: Cadence, day: Day): string {
  const rule = RRULE[cadence];
  const { day: d } = fromDay(day);
  // Dia 29, 30 ou 31: em meses mais curtos, cai no último dia (o que o banco faz).
  if (rule.startsWith('FREQ=MONTHLY') && d >= 29) return `${rule};BYMONTHDAY=${d},-1;BYSETPOS=1`;
  return rule;
}

export function buildIcs(items: CalendarItem[], now = new Date()): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Goteira//Assinaturas//PT-BR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Assinaturas (Goteira)'];

  for (const { series: s, day, cancel } of items) {
    const price = formatBRL(s.amount);
    const link = s.service?.cancel;
    const summary = cancel ? `Cancelar ${s.name} antes de ${formatDayMonth(day)}` : `${s.name} cobra ${price}`;
    const description = cancel
      ? `${s.name} cobra ${price} em ${formatDayMonth(day)}.${link ? ` Para cancelar: ${link}` : ''}`
      : `Cobrança recorrente de ${price}.${link ? ` Para gerenciar ou cancelar: ${link}` : ''}`;
    const reminderDay = cancel ? day - 2 : day;

    lines.push(
      'BEGIN:VEVENT',
      `UID:${s.key.replace(/[^A-Za-z0-9#:-]/g, '-')}-${cancel ? 'cancelar' : 'cobranca'}@goteira`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART;VALUE=DATE:${date(reminderDay)}`,
      `DTEND;VALUE=DATE:${date(reminderDay + 1)}`,
      ...(cancel ? [] : [`RRULE:${rrule(s.cadence, day)}`]),
      `SUMMARY:${escapeText(summary)}`,
      `DESCRIPTION:${escapeText(description)}`,
      ...(link ? [`URL:${link}`] : []),
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeText(summary)}`,
      // 9h de dois dias antes da cobrança (o evento de dia inteiro começa à meia-noite).
      `TRIGGER:${cancel ? 'PT9H' : '-P1DT15H'}`,
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
