import { isPdf, parseTextStatement } from '../core/parse';
import { parseLines } from '../core/parse/lines';
import type { ParsedStatement } from '../core/types';

/** Arquivos maiores que isso não são extrato (e travariam o navegador). */
export const MAX_FILE_BYTES = 30 * 1024 * 1024;

export class UnsupportedFileError extends Error {
  override name = 'UnsupportedFileError';
}

/** Lê um extrato (OFX, CSV, TXT ou PDF) inteiramente no navegador. */
export async function readStatement(name: string, bytes: Uint8Array, password?: string): Promise<ParsedStatement> {
  if (bytes.length > MAX_FILE_BYTES) throw new UnsupportedFileError('Arquivo grande demais para ser um extrato.');
  if (isPdf(bytes)) {
    const { pdfLines } = await import('./pdfText');
    return parseLines(await pdfLines(bytes, password), name);
  }
  if (looksBinary(bytes)) {
    throw new UnsupportedFileError(
      /\.xlsx?$/i.test(name)
        ? 'Planilha do Excel ainda não é lida: no banco, escolha exportar em CSV ou OFX.'
        : 'Este arquivo não parece um extrato. Use OFX, CSV ou o PDF da fatura.',
    );
  }
  return parseTextStatement(bytes, name);
}

/** Muitos bytes nulos ou de controle: não é texto (UTF-16 com BOM é texto). */
function looksBinary(bytes: Uint8Array): boolean {
  if ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff)) return false;
  const sample = bytes.subarray(0, 4096);
  let control = 0;
  for (const b of sample) if (b < 9) control++;
  return sample.length > 0 && control / sample.length > 0.02;
}
