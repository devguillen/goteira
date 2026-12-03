/**
 * Serviços que cobram todo mês no Brasil, com o jeito que aparecem no
 * extrato ("PG *NETFLIX.COM", "APPLE.COM/BILL", "PAG*SmartFit"). Reconhecer
 * o serviço dá o nome certo, a categoria e, quando existe, o endereço
 * oficial para cancelar.
 *
 * Os padrões rodam sobre a descrição já em maiúsculas e sem acentos.
 */

export type Category =
  | 'video'
  | 'audio'
  | 'apps'
  | 'nuvem'
  | 'jogos'
  | 'saude'
  | 'clubes'
  | 'casa'
  | 'telecom'
  | 'transporte'
  | 'banco'
  | 'seguro'
  | 'educacao'
  | 'noticias'
  | 'pix'
  | 'outros';

export const CATEGORY_LABEL: Record<Category, string> = {
  video: 'Streaming de vídeo',
  audio: 'Música, podcasts e livros',
  apps: 'Apps e software',
  nuvem: 'Armazenamento na nuvem',
  jogos: 'Jogos',
  saude: 'Academia e saúde',
  clubes: 'Clubes de delivery e frete',
  casa: 'Contas da casa',
  telecom: 'Celular, internet e TV',
  transporte: 'Transporte',
  banco: 'Tarifas do banco',
  seguro: 'Seguros',
  educacao: 'Cursos e idiomas',
  noticias: 'Jornais e revistas',
  pix: 'Pix e transferências',
  outros: 'Outras cobranças',
};

/** Contas com valor que varia todo mês (luz, água) não são "assinaturas" mas pesam igual. */
export const VARIABLE_CATEGORIES: Category[] = ['casa', 'telecom'];

export interface Service {
  id: string;
  name: string;
  category: Category;
  match: RegExp;
  /** Página oficial de gerenciamento ou cancelamento. */
  cancel?: string;
  tip?: string;
}

const BANK_TIP =
  'Todo banco é obrigado a oferecer os serviços essenciais sem tarifa (Resolução CMN 3.919). O pacote é opcional: dá para pedir a troca pelo gratuito.';

export const SERVICES: Service[] = [
  // Vídeo
  { id: 'netflix', name: 'Netflix', category: 'video', match: /NETFLIX/, cancel: 'https://www.netflix.com/cancelplan' },
  { id: 'disney', name: 'Disney+', category: 'video', match: /DISNEY/, cancel: 'https://www.disneyplus.com/account' },
  { id: 'max', name: 'Max', category: 'video', match: /\bHBO|\bMAX\.COM|HBOMAX|WARNER ?BROS/ },
  {
    id: 'prime',
    name: 'Amazon Prime',
    category: 'video',
    match: /AMAZON ?PRIME|PRIME ?VIDEO|AMZ ?PRIME|AMAZONPRIME|PRIME ?CANAIS/,
    cancel: 'https://www.amazon.com.br/gp/primecentral',
  },
  { id: 'globoplay', name: 'Globoplay', category: 'video', match: /GLOBO ?PLAY|GLOBOPLAY/ },
  { id: 'paramount', name: 'Paramount+', category: 'video', match: /PARAMOUNT/ },
  { id: 'crunchyroll', name: 'Crunchyroll', category: 'video', match: /CRUNCHYROLL/ },
  { id: 'telecine', name: 'Telecine', category: 'video', match: /TELECINE/ },
  { id: 'mubi', name: 'MUBI', category: 'video', match: /\bMUBI\b/ },
  {
    id: 'youtube',
    name: 'YouTube Premium',
    category: 'video',
    match: /YOUTUBE/,
    cancel: 'https://www.youtube.com/paid_memberships',
  },
  // Áudio e leitura
  { id: 'spotify', name: 'Spotify', category: 'audio', match: /SPOTIFY/, cancel: 'https://www.spotify.com/account/subscription/' },
  { id: 'deezer', name: 'Deezer', category: 'audio', match: /DEEZER/ },
  { id: 'tidal', name: 'Tidal', category: 'audio', match: /\bTIDAL\b/ },
  { id: 'amazon-music', name: 'Amazon Music', category: 'audio', match: /AMAZON ?MUSIC/ },
  { id: 'audible', name: 'Audible', category: 'audio', match: /AUDIBLE/ },
  { id: 'kindle', name: 'Kindle Unlimited', category: 'audio', match: /KINDLE ?UNL/ },
  { id: 'skeelo', name: 'Skeelo', category: 'audio', match: /SKEELO/ },
  { id: 'ubook', name: 'Ubook', category: 'audio', match: /\bUBOOK/ },
  // Lojas de apps e plataformas (cobram em nome de vários apps)
  {
    id: 'apple',
    name: 'Apple (iCloud, Music, TV+ ou apps)',
    category: 'nuvem',
    match: /APPLE\.COM|APPLE ?COM ?BILL|ITUNES/,
    cancel: 'https://apps.apple.com/account/subscriptions',
  },
  { id: 'google-one', name: 'Google One', category: 'nuvem', match: /GOOGLE ?\*? ?(ONE|STORAGE)/, cancel: 'https://one.google.com/' },
  {
    id: 'google-play',
    name: 'Google Play (assinatura de app)',
    category: 'apps',
    match: /GOOGLE ?\*|GOOGLE ?PLAY/,
    cancel: 'https://play.google.com/store/account/subscriptions',
  },
  { id: 'xbox', name: 'Xbox Game Pass', category: 'jogos', match: /XBOX|GAME ?PASS/, cancel: 'https://account.microsoft.com/services' },
  {
    id: 'microsoft',
    name: 'Microsoft 365',
    category: 'apps',
    match: /MICROSOFT|MSFT|OFFICE ?365/,
    cancel: 'https://account.microsoft.com/services',
  },
  { id: 'playstation', name: 'PlayStation Plus', category: 'jogos', match: /PLAYSTATION|\bPSN\b|SONY ?INTERACTIVE/ },
  { id: 'nintendo', name: 'Nintendo Switch Online', category: 'jogos', match: /NINTENDO/ },
  { id: 'dropbox', name: 'Dropbox', category: 'nuvem', match: /DROPBOX/ },
  { id: 'openai', name: 'ChatGPT', category: 'apps', match: /OPENAI|CHATGPT/ },
  { id: 'anthropic', name: 'Claude', category: 'apps', match: /ANTHROPIC|CLAUDE\.AI/ },
  { id: 'canva', name: 'Canva', category: 'apps', match: /CANVA/ },
  { id: 'adobe', name: 'Adobe', category: 'apps', match: /ADOBE/ },
  { id: 'notion', name: 'Notion', category: 'apps', match: /NOTION/ },
  { id: 'linkedin', name: 'LinkedIn Premium', category: 'apps', match: /LINKEDIN/ },
  { id: 'tinder', name: 'Tinder', category: 'apps', match: /TINDER/ },
  { id: 'bumble', name: 'Bumble', category: 'apps', match: /BUMBLE/ },
  { id: 'duolingo', name: 'Duolingo', category: 'educacao', match: /DUOLINGO/ },
  { id: 'alura', name: 'Alura', category: 'educacao', match: /ALURA/ },
  { id: 'udemy', name: 'Udemy', category: 'educacao', match: /UDEMY/ },
  { id: 'coursera', name: 'Coursera', category: 'educacao', match: /COURSERA/ },
  // Academia e saúde
  { id: 'smartfit', name: 'Smart Fit', category: 'saude', match: /SMART ?FIT/ },
  { id: 'bluefit', name: 'Bluefit', category: 'saude', match: /BLUEFIT/ },
  { id: 'bodytech', name: 'Bodytech', category: 'saude', match: /BODYTECH/ },
  { id: 'wellhub', name: 'Wellhub (Gympass)', category: 'saude', match: /GYMPASS|WELLHUB/ },
  { id: 'totalpass', name: 'TotalPass', category: 'saude', match: /TOTAL ?PASS/ },
  // Clubes
  { id: 'ifood-clube', name: 'Clube iFood', category: 'clubes', match: /IFOOD ?CLUBE|CLUBE ?IFOOD/ },
  { id: 'uber-one', name: 'Uber One', category: 'clubes', match: /UBER ?ONE/ },
  { id: 'rappi', name: 'Rappi Prime', category: 'clubes', match: /RAPPI ?PRIME/ },
  { id: 'meli', name: 'Meli+', category: 'clubes', match: /MELI ?(\+|MAIS|PLUS)|MERCADO ?LIVRE ?(\+|MAIS)/ },
  // Casa e telecom
  {
    id: 'energia',
    name: 'Conta de luz',
    category: 'casa',
    match: /\bENEL\b|ELETROPAULO|\bCEMIG|\bCOPEL|\bLIGHT ?S|\bCPFL|ENERGISA|EQUATORIAL|NEOENERGIA|COELBA|CELESC|\bCELPE|COSERN|\bRGE\b|EDP ?(SP|ES)/,
  },
  { id: 'agua', name: 'Conta de água', category: 'casa', match: /SABESP|\bCEDAE|COPASA|SANEPAR|EMBASA|COMPESA|CORSAN|\bCAGECE|AGUAS ?DO/ },
  { id: 'gas', name: 'Gás encanado', category: 'casa', match: /COMGAS|NATURGY|\bCEG\b|COMPAGAS/ },
  { id: 'claro', name: 'Claro', category: 'telecom', match: /\bCLARO\b|\bNET ?SERVICOS|\bNET ?COM/ },
  { id: 'vivo', name: 'Vivo', category: 'telecom', match: /\bVIVO\b|TELEFONICA/ },
  { id: 'tim', name: 'TIM', category: 'telecom', match: /\bTIM\b/ },
  { id: 'oi', name: 'Oi', category: 'telecom', match: /\bOI ?(FIBRA|MOVEL|S\.?A)?\b/ },
  { id: 'sky', name: 'Sky', category: 'telecom', match: /\bSKY\b/ },
  // Transporte
  { id: 'tag', name: 'Tag de pedágio', category: 'transporte', match: /SEM ?PARAR|CONECTCAR|VELOE|TAGGY|MOVE ?MAIS/ },
  // Banco e seguros (os esquecidos de verdade)
  { id: 'anuidade', name: 'Anuidade do cartão', category: 'banco', match: /ANUIDADE/, tip: 'Muitos bancos isentam a anuidade a pedido ou com um gasto mínimo por mês. Vale ligar e pedir.' },
  {
    id: 'tarifa',
    name: 'Tarifa do pacote de serviços',
    category: 'banco',
    match: /TARIFA|PACOTE (DE )?SERV|CESTA (DE )?SERV|MENSALIDADE (DO )?PACOTE|MANUTENCAO (DE )?CONTA|\bTAR\.? ?(PACOTE|MENS|CESTA)/,
    tip: BANK_TIP,
  },
  {
    id: 'seguro',
    name: 'Seguro',
    category: 'seguro',
    match: /SEGURO|CARTAO PROTEGIDO|PROTECAO (DO )?CARTAO|PERDA E ROUBO|\bASSIST(ENCIA)? ?24/,
    tip: 'Seguros de cartão e "proteção" muitas vezes são incluídos sem a pessoa perceber. O cancelamento é pelo app ou pela central do banco.',
  },
  // Jornais
  { id: 'jornal', name: 'Assinatura de jornal', category: 'noticias', match: /FOLHA ?DE|ESTADAO|O ?GLOBO|VALOR ?ECON|\bUOL\b/ },
];

export function findService(normalized: string): Service | undefined {
  return SERVICES.find((s) => s.match.test(normalized));
}

export function serviceById(id: string): Service | undefined {
  return SERVICES.find((s) => s.id === id);
}
