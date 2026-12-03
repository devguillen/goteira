/**
 * Dinheiro sempre em centavos inteiros. Negativo = dinheiro saindo da conta.
 */

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const brlRound = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });

/** "R$ 1.234,56" com espaço comum (o Intl usa um espaço especial que atrapalha ao copiar). */
export function formatBRL(cents: number, options: { round?: boolean } = {}): string {
  const format = options.round ? brlRound : brl;
  return format.format(cents / 100).replace(/\u00a0/g, ' ');
}

/**
 * Lê um valor do jeito que os bancos brasileiros exportam. Aceita:
 * "1.234,56", "-1.234,56", "R$ -12,90", "-R$ 12,90", "1234.56", "(12,90)",
 * "12,90 D" e "12,90 C" (débito e crédito), "12,90-" (sinal no fim).
 * Devolve centavos, ou null se não for um valor.
 */
export function parseAmount(raw: string): number | null {
  let text = raw.trim().replace(/\u00a0/g, ' ');
  if (!text) return null;
  let negative = false;

  // Débito/crédito no fim ("12,90 D"), comum em extratos impressos.
  const dc = /^(.*?)\s*([DC])$/i.exec(text);
  if (dc && /\d/.test(dc[1])) {
    negative = dc[2].toUpperCase() === 'D';
    text = dc[1];
  }
  if (/^\(.*\)$/.test(text)) {
    negative = true;
    text = text.slice(1, -1);
  }
  text = text.replace(/R\$/gi, '').replace(/\s+/g, '');
  if (text.startsWith('-')) {
    negative = !negative;
    text = text.slice(1);
  } else if (text.startsWith('+')) text = text.slice(1);
  if (text.endsWith('-')) {
    negative = !negative;
    text = text.slice(0, -1);
  }
  if (text.startsWith('-')) {
    negative = !negative;
    text = text.slice(1);
  }
  if (!/^[\d.,]+$/.test(text) || !/\d/.test(text)) return null;

  const lastComma = text.lastIndexOf(',');
  const lastDot = text.lastIndexOf('.');
  let integer: string;
  let fraction = '';
  if (lastComma > lastDot) {
    // "1.234,56": vírgula decimal
    integer = text.slice(0, lastComma).replace(/\./g, '');
    fraction = text.slice(lastComma + 1);
  } else if (lastDot > lastComma) {
    const tail = text.slice(lastDot + 1);
    // "1.234" com três dígitos depois do ponto e sem vírgula: é milhar, não decimal.
    if (lastComma === -1 && tail.length === 3 && /^\d{1,3}(\.\d{3})+$/.test(text)) {
      integer = text.replace(/\./g, '');
    } else {
      integer = text.slice(0, lastDot).replace(/,/g, '');
      fraction = tail;
    }
  } else {
    integer = text;
  }
  if (!/^\d*$/.test(integer) || !/^\d*$/.test(fraction) || fraction.length > 2) return null;
  const cents = Number(integer || '0') * 100 + Number(fraction.padEnd(2, '0') || '0');
  if (!Number.isSafeInteger(cents)) return null;
  return negative ? -cents : cents;
}
