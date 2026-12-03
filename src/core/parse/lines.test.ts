import { describe, expect, it } from 'vitest';
import { toDay } from '../dates';
import { parseLines } from './lines';

// Linhas como saem de uma fatura de cartão em PDF (texto extraído pelo pdf.js).
const FATURA = [
  'Banco Exemplo   Fatura do cartão',
  'Vencimento: 10/01/2027   Fechamento: 03/01/2027',
  'Lançamentos',
  '28/12  NETFLIX.COM  44,90',
  '29/12  IFD*RESTAURANTE BOM SABOR  58,40',
  '02/01  SPOTIFY  21,90',
  '02/01  PAG*SmartFit  119,90',
  '03/01  PAGAMENTO EFETUADO  -1.250,00',
  'Total da fatura   R$ 1.394,15',
  '15 DEZ  AMAZON PRIME CANAIS  14,90',
];

describe('parseLines', () => {
  const r = parseLines(FATURA, 'fatura.pdf');

  it('acha os lançamentos (data no começo, valor no fim) e ignora total e cabeçalho', () => {
    expect(r.transactions.map((t) => t.description)).toEqual([
      'NETFLIX.COM',
      'IFD*RESTAURANTE BOM SABOR',
      'SPOTIFY',
      'PAG*SmartFit',
      'PAGAMENTO EFETUADO',
      'AMAZON PRIME CANAIS',
    ]);
  });

  it('dezembro numa fatura de janeiro fica no ano anterior', () => {
    expect(r.transactions[0].day).toBe(toDay(2026, 12, 28));
    expect(r.transactions[2].day).toBe(toDay(2027, 1, 2));
    expect(r.transactions[5].day).toBe(toDay(2026, 12, 15));
  });

  it('fatura: compra positiva vira saída e pagamento vira entrada', () => {
    expect(r.flipped).toBe(true);
    expect(r.transactions[0].amount).toBe(-4490);
    expect(r.transactions[4].amount).toBe(125000);
  });

  it('avisa quando não acha nada', () => {
    expect(parseLines(['Olá', 'Página 1'], 'x.pdf').warnings[0]).toContain('OFX ou CSV');
  });
});
