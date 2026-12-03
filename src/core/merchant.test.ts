import { describe, expect, it } from 'vitest';
import { SERVICES } from './catalog';
import { parseMerchant } from './merchant';

describe('parseMerchant', () => {
  it.each([
    'PG *NETFLIX.COM SAO PAULO BR',
    'Compra no débito - Netflix.com',
    'NETFLIX.COM 0123456789',
    'NETFLIX ENTRETENIMENTO BRASIL',
  ])('"%s" é a Netflix', (description) => {
    const m = parseMerchant(description);
    expect(m.key).toBe('servico:netflix');
    expect(m.name).toBe('Netflix');
    expect(m.service?.cancel).toContain('netflix.com');
  });

  it.each([
    ['APPLE.COM/BILL', 'apple'],
    ['PAG*SmartFit', 'smartfit'],
    ['EBANX*SPOTIFY', 'spotify'],
    ['DL*GOOGLE YouTube', 'youtube'],
    ['GOOGLE *Google One', 'google-one'],
    ['GOOGLE *Duolingo', 'duolingo'],
    ['AMAZON PRIME CANAIS', 'prime'],
    ['AmazonPrimeBR', 'prime'],
    ['MSFT *XBOX GAME PASS', 'xbox'],
    ['PAGTO ELETRON COBRANCA SKY', 'sky'],
    ['TARIFA PACOTE SERVIÇOS', 'tarifa'],
    ['CESTA DE SERVICOS', 'tarifa'],
    ['ANUIDADE DIFERENCIADA 05/12', 'anuidade'],
    ['SEGURO CARTAO PROTEGIDO', 'seguro'],
    ['DEB AUTOR ENEL SP', 'energia'],
    ['SEM PARAR MENSALIDADE', 'tag'],
    ['OPENAI *CHATGPT SUBSCR', 'openai'],
  ])('"%s" → %s', (description, id) => {
    expect(parseMerchant(description).service?.id).toBe(id);
  });

  it('o mesmo estabelecimento desconhecido vira a mesma chave todo mês', () => {
    const a = parseMerchant('PAG*ACADEMIA DO BAIRRO 00012345');
    const b = parseMerchant('PG *ACADEMIA DO BAIRRO 00098765 SAO PAULO BR');
    expect(a.key).toBe(b.key);
    expect(a.name).toBe('Academia do Bairro');
  });

  it('reconhece parcela e tira do nome', () => {
    expect(parseMerchant('MAGAZINE LUIZA 03/10')).toMatchObject({ name: 'Magazine Luiza', installment: { number: 3, total: 10 } });
    expect(parseMerchant('MERCADOLIVRE PARC 02 DE 06').installment).toEqual({ number: 2, total: 6 });
    expect(parseMerchant('LOJA X 13/12').installment).toBeUndefined(); // 13 de 12 não é parcela
    expect(parseMerchant('ANUIDADE DIFERENCIADA 05/12').installment).toBeUndefined(); // renova todo ano
  });

  it('no Pix do Nubank, fica só o nome (sem CPF mascarado nem banco)', () => {
    const m = parseMerchant('Transferência enviada pelo Pix - JOANA PEREIRA - •••.456.789-•• - NU PAGAMENTOS - IP');
    expect(m).toMatchObject({ name: 'Joana Pereira', transfer: true, key: 'JOANA PEREIRA' });
  });

  it('marca Pix para pessoa como transferência', () => {
    const m = parseMerchant('Transferência enviada pelo Pix - JOÃO DA SILVA');
    expect(m.transfer).toBe(true);
    expect(m.name).toBe('João da Silva');
  });

  it('não confunde Uber (corrida) com Uber One (assinatura), nem iFood (pedido) com Clube iFood', () => {
    expect(parseMerchant('UBER *TRIP HELP.UBER.COM').service).toBeUndefined();
    expect(parseMerchant('UBER *ONE MEMBERSHIP').service?.id).toBe('uber-one');
    expect(parseMerchant('IFD*RESTAURANTE BOM SABOR').service).toBeUndefined();
  });

  it('todo link de cancelamento é https e de domínio do próprio serviço', () => {
    for (const s of SERVICES.filter((x) => x.cancel)) expect(s.cancel).toMatch(/^https:\/\/[a-z0-9.-]+\.(com|com\.br)\//);
  });
});
