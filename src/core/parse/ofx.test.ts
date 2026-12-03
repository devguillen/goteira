import { describe, expect, it } from 'vitest';
import { toDay } from '../dates';
import { decodeText } from '../encoding';
import { looksLikeOfx, parseOfx } from './ofx';

// OFX 1.x (SGML), do jeito que bancos brasileiros exportam: tags de valor sem fechamento,
// cabeçalho com CHARSET 1252 e descrição no MEMO.
const SGML = `OFXHEADER:100
DATA:OFXSGML
VERSION:102
SECURITY:NONE
ENCODING:USASCII
CHARSET:1252
COMPRESSION:NONE
OLDFILEUID:NONE
NEWFILEUID:NONE

<OFX>
<SIGNONMSGSRSV1><SONRS><STATUS><CODE>0<SEVERITY>INFO</STATUS><DTSERVER>20261203120000[-3:BRT]<LANGUAGE>POR</SONRS></SIGNONMSGSRSV1>
<BANKMSGSRSV1><STMTTRNRS><TRNUID>1<STMTRS><CURDEF>BRL
<BANKACCTFROM><BANKID>0341<ACCTID>12345-6<ACCTTYPE>CHECKING</BANKACCTFROM>
<BANKTRANLIST><DTSTART>20261101<DTEND>20261130
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261105120000[-3:BRT]
<TRNAMT>-39.90
<FITID>20261105001
<MEMO>PG *NETFLIX.COM
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261110
<TRNAMT>-49,90
<FITID>20261110002
<MEMO>TARIFA PACOTE SERVIÇOS
</STMTTRN>
<STMTTRN>
<TRNTYPE>CREDIT
<DTPOSTED>20261115
<TRNAMT>3500.00
<FITID>20261115003
<NAME>SALARIO
<MEMO>EMPRESA &amp; CIA
</STMTTRN>
<STMTTRN>
<TRNTYPE>DEBIT
<DTPOSTED>20261105120000[-3:BRT]
<TRNAMT>-39.90
<FITID>20261105001
<MEMO>PG *NETFLIX.COM
</STMTTRN>
</BANKTRANLIST></STMTRS></STMTTRNRS></BANKMSGSRSV1></OFX>`;

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<?OFX OFXHEADER="200" VERSION="211"?>
<OFX><CREDITCARDMSGSRSV1><CCSTMTTRNRS><CCSTMTRS><BANKTRANLIST>
  <STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261102</DTPOSTED><TRNAMT>-21.90</TRNAMT><FITID>a1</FITID><NAME>Spotify</NAME></STMTTRN>
  <STMTTRN><TRNTYPE>DEBIT</TRNTYPE><DTPOSTED>20261103</DTPOSTED><TRNAMT>-12.00</TRNAMT><FITID>a2</FITID><NAME>Uber</NAME><MEMO>Uber</MEMO></STMTTRN>
</BANKTRANLIST></CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1></OFX>`;

describe('parseOfx', () => {
  it('lê OFX 1.x (SGML) com tags sem fechamento e vírgula decimal', () => {
    const r = parseOfx(SGML, 'itau.ofx');
    expect(r.transactions.map((t) => [t.description, t.amount])).toEqual([
      ['PG *NETFLIX.COM', -3990],
      ['TARIFA PACOTE SERVIÇOS', -4990],
      ['SALARIO - EMPRESA & CIA', 350000],
    ]);
    expect(r.transactions[0].day).toBe(toDay(2026, 11, 5));
  });

  it('não duplica lançamento repetido no arquivo (mesmo FITID)', () => {
    expect(parseOfx(SGML, 'itau.ofx').transactions).toHaveLength(3);
  });

  it('lê OFX 2.x (XML) de cartão, sem repetir NAME igual ao MEMO', () => {
    const r = parseOfx(XML, 'cartao.ofx');
    expect(r.transactions.map((t) => t.description)).toEqual(['Spotify', 'Uber']);
    expect(r.transactions[1].amount).toBe(-1200);
  });

  it('funciona com o arquivo em Windows-1252', () => {
    const bytes = new Uint8Array([...SGML].map((c) => (c === 'Ç' ? 0xc7 : c.charCodeAt(0))));
    const r = parseOfx(decodeText(bytes), 'itau.ofx');
    expect(r.transactions[1].description).toBe('TARIFA PACOTE SERVIÇOS');
  });

  it('reconhece OFX pelo conteúdo', () => {
    expect(looksLikeOfx(SGML)).toBe(true);
    expect(looksLikeOfx(XML)).toBe(true);
    expect(looksLikeOfx('Data;Valor;Descrição')).toBe(false);
  });
});
