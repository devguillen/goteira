// Gera os extratos de teste em e2e/fixtures, nos formatos que os bancos exportam:
//   nubank-conta.csv       conta corrente, UTF-8, colunas do Nubank
//   itau-extrato.ofx       OFX 1.x (SGML, tags sem fechamento), em Windows-1252
//   faturas-cartao.pdf     três faturas de cartão em duas colunas, com senha "123"
//
// Uso: node scripts/make-fixtures.mjs   (precisa do qpdf para pôr a senha no PDF)
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const out = new URL('../e2e/fixtures/', import.meta.url);
mkdirSync(out, { recursive: true });

// Sorteio com semente: o mesmo arquivo toda vez.
let seed = 42;
const random = () => {
  seed = (seed * 1103515245 + 12345) % 2147483648;
  return seed / 2147483648;
};
const between = (min, max) => Math.round((min + random() * (max - min)) * 100) / 100;
const pad = (n) => String(n).padStart(2, '0');
const br = (v) => Math.abs(v).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

// ---------------------------------------------------------------- Nubank (CSV)
{
  const rows = [['Data', 'Valor', 'Identificador', 'Descrição']];
  let id = 0;
  const add = (m, d, value, description) =>
    rows.push([`${pad(d)}/${pad(m)}/2026`, value.toFixed(2), `6${String(++id).padStart(7, '0')}-a1b2-4c3d`, description]);
  for (let m = 6; m <= 11; m++) {
    add(m, 5, 4200, 'Transferência recebida pelo Pix - ACME TECNOLOGIA LTDA - 12.345.678/0001-90 - ITAÚ UNIBANCO S.A.');
    add(m, 5, -129.9, 'Compra no débito - SMARTFIT');
    add(m, 12, -21.9, 'Compra no débito - Spotify');
    add(m, 10, -220, 'Transferência enviada pelo Pix - JOANA PEREIRA - •••.456.789-•• - NU PAGAMENTOS - IP');
    add(m, 15, -119.9, 'Pagamento de boleto efetuado - CLARO S.A.');
    add(m, 18, -1480 - m * 13, 'Pagamento de fatura');
    for (let i = 0; i < 9; i++) {
      const [name, min, max] = [
        ['Compra no débito - PADARIA REAL', 6, 38],
        ['Compra no débito - IFD*CANTINA DA NONNA', 38, 96],
        ['Compra no débito - SUPERMERCADO ZONA SUL', 45, 310],
        ['Compra no débito - UBER *TRIP', 11, 52],
      ][i % 4];
      add(m, 1 + Math.floor(random() * 28), -between(min, max), name);
    }
  }
  add(9, 14, -21.9, 'Compra no débito - Spotify'); // cobrou duas vezes
  const csv = rows.map((r) => r.map((c) => (/[,"]/.test(c) ? `"${c.replace(/"/g, '""')}"` : c)).join(',')).join('\n');
  writeFileSync(new URL('nubank-conta.csv', out), csv + '\n');
}

// ---------------------------------------------------------------- Itaú (OFX)
{
  const tx = [];
  let n = 0;
  const add = (m, d, value, memo) => tx.push({ date: `2026${pad(m)}${pad(d)}`, value, memo, id: `2026${pad(m)}${pad(d)}${String(++n).padStart(4, '0')}` });
  for (let m = 8; m <= 11; m++) {
    add(m, 1, -64.5, 'TAR PACOTE ITAU');
    add(m, 5, -1800, 'PIX ENVIADO MARCOS A SILVA');
    add(m, 16, -9.9, 'SEGURO CARTAO PROTEGIDO');
    add(m, 20, -50, 'ASSOCIAÇÃO DOS MORADORES');
    add(m, 24, -between(82, 131), 'DEB AUTOR SABESP 0034981272');
    add(m, 3 + Math.floor(random() * 20), -between(20, 160), 'COMPRA CARTAO - DROGARIA SÃO PAULO');
  }
  tx.sort((a, b) => a.date.localeCompare(b.date));
  const body = tx
    .map(
      (t) => `<STMTTRN>
<TRNTYPE>${t.value < 0 ? 'DEBIT' : 'CREDIT'}
<DTPOSTED>${t.date}100000[-03:EST]
<TRNAMT>${t.value.toFixed(2)}
<FITID>${t.id}
<CHECKNUM>${t.id.slice(-6)}
<MEMO>${t.memo}
</STMTTRN>`,
    )
    .join('\n');
  const ofx = `OFXHEADER:100
DATA:OFXSGML
VERSION:102
SECURITY:NONE
ENCODING:USASCII
CHARSET:1252
COMPRESSION:NONE
OLDFILEUID:NONE
NEWFILEUID:NONE

<OFX>
<SIGNONMSGSRSV1>
<SONRS>
<STATUS>
<CODE>0
<SEVERITY>INFO
</STATUS>
<DTSERVER>20261201120000[-03:EST]
<LANGUAGE>POR
</SONRS>
</SIGNONMSGSRSV1>
<BANKMSGSRSV1>
<STMTTRNRS>
<TRNUID>1001
<STATUS>
<CODE>0
<SEVERITY>INFO
</STATUS>
<STMTRS>
<CURDEF>BRL
<BANKACCTFROM>
<BANKID>0341
<ACCTID>1234567890
<ACCTTYPE>CHECKING
</BANKACCTFROM>
<BANKTRANLIST>
<DTSTART>20260801100000[-03:EST]
<DTEND>20261130100000[-03:EST]
${body}
</BANKTRANLIST>
<LEDGERBAL>
<BALAMT>3120.44
<DTASOF>20261130100000[-03:EST]
</LEDGERBAL>
</STMTRS>
</STMTTRNRS>
</BANKMSGSRSV1>
</OFX>
`;
  // Windows-1252: os acentos ocupam um byte, como no arquivo que o banco entrega.
  const bytes = Uint8Array.from(ofx.replace(/\n/g, '\r\n'), (c) => {
    const code = c.charCodeAt(0);
    if (code > 255) throw new Error(`caractere fora do Windows-1252: ${c}`);
    return code;
  });
  writeFileSync(new URL('itau-extrato.ofx', out), bytes);
}

// ---------------------------------------------------------------- Faturas (PDF)
{
  const doc = await PDFDocument.create();
  doc.setTitle('Faturas do cartão');
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.12, 0.13, 0.16);
  const months = [
    { m: 9, name: 'setembro', due: '10/10/2026', netflix: 39.9 },
    { m: 10, name: 'outubro', due: '10/11/2026', netflix: 44.9 },
    { m: 11, name: 'novembro', due: '10/12/2026', netflix: 44.9 },
  ];
  for (const [i, f] of months.entries()) {
    const page = doc.addPage([595.28, 841.89]);
    const items = [
      [3, 'AMAZONPRIMEBR', 19.9],
      [5, 'NETFLIX.COM', f.netflix],
      [8, `MAGAZINE LUIZA ${pad(i + 3)}/10`, 189.9],
      [9, 'APPLE.COM/BILL', 4.9],
      [16, `ANUIDADE DIFERENCIADA ${pad(i + 7)}/12`, 32],
      [18, 'DISNEY PLUS', 33.9],
    ];
    for (let k = 0; k < 10; k++) {
      const [name, min, max] = [
        ['UBER *TRIP', 9, 48],
        ['IFD*BURGER KING', 28, 74],
        ['PG *RAIA DROGASIL', 15, 120],
        ['POSTO IPIRANGA', 90, 240],
        ['MERCADOLIVRE*VENDEDOR', 30, 210],
      ][k % 5];
      items.push([1 + Math.floor(random() * 27), name, between(min, max)]);
    }
    items.sort((a, b) => a[0] - b[0]);
    const total = items.reduce((s, it) => s + it[2], 0);

    page.drawText(`Fatura de ${f.name} de 2026`, { x: 48, y: 780, size: 20, font: bold, color: ink });
    page.drawText(`Vencimento ${f.due}      Total da fatura R$ ${br(total)}`, { x: 48, y: 752, size: 11, font, color: ink });
    page.drawText('Lançamentos', { x: 48, y: 712, size: 12, font: bold, color: ink });
    // Duas colunas, como em muitas faturas: a esquerda e depois a direita.
    const half = Math.ceil(items.length / 2);
    items.forEach(([d, name, value], k) => {
      const col = k < half ? 0 : 1;
      const row = col ? k - half : k;
      const x = 48 + col * 262;
      const y = 688 - row * 17;
      const date = `${pad(d)}/${pad(f.m)}`;
      const amount = br(value);
      page.drawText(date, { x, y, size: 9.5, font, color: ink });
      page.drawText(name, { x: x + 36, y, size: 9.5, font, color: ink });
      page.drawText(amount, { x: x + 236 - font.widthOfTextAtSize(amount, 9.5), y, size: 9.5, font, color: ink });
    });
    page.drawText('Pagamento mínimo e encargos: consulte o app.', { x: 48, y: 120, size: 9, font, color: rgb(0.4, 0.4, 0.45) });
  }
  const plain = new URL('faturas-sem-senha.pdf', out);
  writeFileSync(plain, await doc.save());
  execFileSync('qpdf', ['--encrypt', '123', 'dono-123', '256', '--', plain.pathname, new URL('faturas-cartao.pdf', out).pathname]);
  rmSync(plain);
}

console.log('ok');
