import { describe, expect, it } from 'vitest';
import { toDay } from '../dates';
import { detectDelimiter, parseCsv, splitCsvLine } from './csv';

const amounts = (text: string) => parseCsv(text, 'x.csv').transactions.map((t) => [t.description, t.amount]);

describe('splitCsvLine', () => {
  it('respeita aspas e aspas escapadas', () => {
    expect(splitCsvLine('2026-11-01,"Padaria, Café ""Bom""",12.50', ',')).toEqual(['2026-11-01', 'Padaria, Café "Bom"', '12.50']);
  });
});

describe('detectDelimiter', () => {
  it('escolhe o separador que dá colunas consistentes, mesmo com vírgula decimal', () => {
    expect(detectDelimiter(['Data;Descrição;Valor', '01/11/2026;Netflix;-39,90', '02/11/2026;Uber;-12,00'])).toBe(';');
    expect(detectDelimiter(['date,title,amount', '2026-11-01,Netflix,39.90'])).toBe(',');
  });
});

describe('parseCsv', () => {
  it('extrato de conta no estilo Nubank: valor negativo para saída, coluna de identificador ignorada', () => {
    const csv = `Data,Valor,Identificador,Descrição
05/11/2026,-39.90,6543a1b2-0000-4000-8000-000000000001,Compra no débito - Netflix.com
10/11/2026,3500.00,6543a1b2-0000-4000-8000-000000000002,Transferência recebida pelo Pix - EMPRESA LTDA
12/11/2026,-21.90,6543a1b2-0000-4000-8000-000000000003,Compra no débito - Spotify`;
    const r = parseCsv(csv, 'nubank.csv');
    expect(r.flipped).toBe(false);
    expect(r.transactions.map((t) => [t.description, t.amount])).toEqual([
      ['Compra no débito - Netflix.com', -3990],
      ['Transferência recebida pelo Pix - EMPRESA LTDA', 350000],
      ['Compra no débito - Spotify', -2190],
    ]);
    expect(r.transactions[0].day).toBe(toDay(2026, 11, 5));
  });

  it('fatura de cartão no estilo Nubank: compra positiva vira saída', () => {
    const csv = `date,title,amount
2026-11-02,Netflix.com,39.90
2026-11-03,Ifood *Ifood,54.30
2026-11-05,Spotify,21.90
2026-11-10,Pagamento recebido,-500.00`;
    const r = parseCsv(csv, 'fatura.csv');
    expect(r.flipped).toBe(true);
    expect(r.transactions.map((t) => t.amount)).toEqual([-3990, -5430, -2190, 50000]);
  });

  it('extrato com linhas de apresentação antes da tabela, ponto e vírgula e coluna de saldo', () => {
    const csv = `Extrato Conta Corrente
Conta ;12345-6
Período ;01/11/2026 a 30/11/2026

Data Lançamento;Histórico;Descrição;Valor;Saldo
01/11/2026;Pix enviado ;Maria da Silva;-150,00;1.350,00
05/11/2026;Compra no débito;NETFLIX.COM;-39,90;1.310,10
10/11/2026;Tarifa;TARIFA PACOTE SERVIÇOS;-49,90;1.260,20`;
    const r = parseCsv(csv, 'inter.csv');
    expect(r.flipped).toBe(false);
    // "Histórico" e "Descrição" juntos: sem perder o nome de quem cobrou.
    expect(r.transactions.map((t) => [t.description, t.amount])).toEqual([
      ['Pix enviado - Maria da Silva', -15000],
      ['Compra no débito - NETFLIX.COM', -3990],
      ['Tarifa - TARIFA PACOTE SERVIÇOS', -4990],
    ]);
  });

  it('colunas separadas de débito e crédito', () => {
    const csv = `Data;Lançamento;Débito (R$);Crédito (R$);Saldo (R$)
01/11/2026;SALDO ANTERIOR;;;1.000,00
03/11/2026;PAGTO ELETRON COBRANCA SKY;99,90;;900,10
04/11/2026;TED RECEBIDA;;2.000,00;2.900,10`;
    expect(amounts(csv)).toEqual([
      ['PAGTO ELETRON COBRANCA SKY', -9990],
      ['TED RECEBIDA', 200000],
    ]);
  });

  it('sem cabeçalho: acha data, descrição e valor pelo conteúdo', () => {
    const csv = `03/11/2026;APPLE.COM/BILL;-10,90
05/11/2026;SMART FIT;-119,90
07/11/2026;PIX RECEBIDO;200,00`;
    expect(amounts(csv)).toEqual([
      ['APPLE.COM/BILL', -1090],
      ['SMART FIT', -11990],
      ['PIX RECEBIDO', 20000],
    ]);
  });

  it('diz quando não reconhece', () => {
    expect(parseCsv('nome;idade\nAna;30', 'x.csv').warnings[0]).toContain('Não reconheci');
  });
});
