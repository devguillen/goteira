import type { Day } from './dates';

/** Um lançamento do extrato ou da fatura. */
export interface Transaction {
  /** Identificador estável (FITID do OFX, ou arquivo + linha). */
  id: string;
  day: Day;
  /** Descrição como veio do banco ("PG *NETFLIX.COM SAO PAULO BR"). */
  description: string;
  /** Centavos. Negativo = dinheiro saindo. */
  amount: number;
  /** Nome do arquivo de onde veio. */
  source: string;
}

export type StatementFormat = 'ofx' | 'csv' | 'pdf';

export interface ParsedStatement {
  format: StatementFormat;
  transactions: Transaction[];
  /** O sinal dos valores foi invertido (fatura de cartão, onde compra vem positiva). */
  flipped: boolean;
  /** Observações para mostrar à pessoa (linhas ignoradas etc.). */
  warnings: string[];
}
