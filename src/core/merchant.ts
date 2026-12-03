import { findService, type Service } from './catalog';

/**
 * Transforma a descrição do banco num "nome de quem cobrou" estável.
 *
 * "PG *NETFLIX.COM SAO PAULO BR", "Compra no débito - Netflix.com" e
 * "NETFLIX.COM 0123456" são a mesma cobrança. Para agrupar, tiramos o que
 * muda de um mês para o outro ou de um banco para o outro: o intermediário
 * de pagamento ("PG *", "PAG*", "EBANX*", "MP*"), o tipo de lançamento
 * ("Compra no débito -"), números de pedido, a cidade e o país.
 */

export interface Merchant {
  /** Chave para agrupar cobranças do mesmo lugar. */
  key: string;
  /** Nome para mostrar. */
  name: string;
  service?: Service;
  /** Compra parcelada ("03/10"): não é assinatura, mas também pesa todo mês. */
  installment?: { number: number; total: number };
  /** Pix ou transferência para uma pessoa. */
  transfer: boolean;
}

export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const OPERATION_PREFIXES = [
  /^COMPRA (NO )?(CARTAO )?(DE )?(DEBITO|CREDITO)( VIA NUPAY)?\s*[-:]?\s*/,
  /^COMPRA (COM CARTAO|CARTAO)\s*[-:]?\s*/,
  /^PAGTO? ?ELETRON(ICO)? ?(COBRANCA|COB)?\s*[-:]?\s*/,
  /^PAGAMENTO (DE )?(BOLETO|CONTA|FATURA)?\s*[-:]?\s*/,
  /^DEB(ITO)?\.? ?AUT(OMATICO|OR)?\.?\s*[-:]?\s*/,
  /^DEBITO (EM CONTA)?\s*[-:]?\s*/,
  /^(PIX|TED|DOC|TEV|TRANSF(ERENCIA)?)( ENVIAD[OA]| EMITID[OA]| AGENDAD[OA]| RECEBID[OA])?( PELO PIX)?\s*[-:]?\s*/,
  /^(ENVIO|TRANSFERENCIA) (DE )?PIX\s*[-:]?\s*/,
  /^(COMPRA|PAGAMENTO|CARTAO)\s*[-:]\s*/,
];

const PROCESSORS = /^(PG|PAG|PAGSEGURO|PAGSEG|MP|MERCADOPAGO|MERCPAGO|EBANX|EBN|DL|DLOCAL|PAYPAL|PP|IZ|SUMUP|EC|EZ|HTM|PICPAY|STONE|CIELO|GETNET|CEA|ASAAS|IUGU|VINDI|PAGARME)\s*\*\s*/;

const COUNTRY_SUFFIX = /\s+(BR|BRA|BRASIL|US|USA|NL|IE|GB|LU|SG)$/;
const CITY_SUFFIX =
  /\s+(SAO PAULO|RIO DE JANEIRO|BARUERI|OSASCO|CURITIBA|BELO HORIZONTE|PORTO ALEGRE|BRASILIA|SALVADOR|RECIFE|FORTALEZA|CAMPINAS|GOIANIA|FLORIANOPOLIS|SANTANA DE PARNAIBA|AMSTERDAM|DUBLIN|LOS GATOS|SAN FRANCISCO|LUXEMBOURG|SEATTLE|MOUNTAIN VIEW)$/;

export function parseMerchant(description: string): Merchant {
  let text = normalizeText(description);

  let installment: Merchant['installment'];
  const parc = /\s*(?:PARC(?:ELA)?\.?\s*)?(\d{1,2})\s*(?:\/|DE)\s*(\d{1,2})\s*$/.exec(text);
  if (parc) {
    const number = Number(parc[1]);
    const total = Number(parc[2]);
    if (total >= 2 && total <= 48 && number >= 1 && number <= total) {
      installment = { number, total };
      text = text.slice(0, parc.index).trim();
    }
  }

  const wasTransfer = /^(PIX|TED|DOC|TEV|TRANSF|ENVIO|TRANSFERENCIA)/.test(text);
  for (const prefix of OPERATION_PREFIXES) text = text.replace(prefix, '');
  // Pix no Nubank e em outros bancos: "NOME - CPF mascarado - BANCO". Só o nome interessa.
  if (wasTransfer) text = text.split(' - ')[0];
  text = text.replace(PROCESSORS, '');
  // Números longos (pedido, autorização, CPF/CNPJ) e datas mudam a cada mês.
  text = text
    .replace(/\b\d{2}\/\d{2}(\/\d{2,4})?\b/g, ' ')
    .replace(/\b[\d.\-/]{5,}\b/g, ' ')
    .replace(/[*#|•]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  for (let i = 0; i < 2; i++) text = text.replace(COUNTRY_SUFFIX, '').replace(CITY_SUFFIX, '').trim();

  const service = findService(text) ?? findService(normalizeText(description));
  // Anuidade e seguro "parcelados" (05/12) se renovam todo ano: são cobrança fixa, não compra.
  if (service && (service.category === 'banco' || service.category === 'seguro')) installment = undefined;
  const key = service ? `servico:${service.id}` : text.replace(/[^A-Z0-9 ]/g, '').replace(/\s+/g, ' ').trim() || normalizeText(description);
  const transfer = wasTransfer && !service;

  return { key, name: service?.name ?? titleCase(withAccents(text, description) || description), service, installment, transfer };
}

/**
 * Recupera os acentos do trecho limpo procurando-o na descrição original
 * ("JOAO DA SILVA" → "JOÃO DA SILVA"). A normalização troca cada letra por
 * uma só, então as posições batem.
 */
function withAccents(clean: string, original: string): string {
  if (!clean) return '';
  const perChar = [...original].map((c) => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase());
  if (perChar.some((c) => c.length !== 1)) return clean;
  const flat = perChar.join('').replace(/\s/g, ' ');
  const at = flat.indexOf(clean);
  return at >= 0 ? [...original].slice(at, at + clean.length).join('') : clean;
}

const SMALL_WORDS = new Set(['DE', 'DA', 'DO', 'DAS', 'DOS', 'E', 'EM', 'NO', 'NA']);

export function titleCase(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('pt-BR')
    .split(' ')
    .map((w, i) => (i > 0 && SMALL_WORDS.has(normalizeText(w)) ? w : w.charAt(0).toLocaleUpperCase('pt-BR') + w.slice(1)))
    .join(' ');
}
