import type { TextItem } from 'pdfjs-dist/types/src/display/api';
import { piecesToLines, type TextPiece } from '../core/parse/layout';

/**
 * Texto de um PDF, linha a linha. O pdf.js só é baixado quando alguém
 * escolhe um PDF: quem usa OFX ou CSV não paga por ele.
 */

type PdfJs = typeof import('pdfjs-dist');

let lib: Promise<PdfJs> | null = null;

function pdfjs(): Promise<PdfJs> {
  lib ??= (async () => {
    const [mod, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
    mod.GlobalWorkerOptions.workerSrc = worker.default;
    return mod;
  })();
  return lib;
}

export class PasswordNeededError extends Error {
  override name = 'PasswordNeededError';
  constructor(readonly incorrect: boolean) {
    super(incorrect ? 'Senha incorreta.' : 'Este PDF tem senha.');
  }
}

export class InvalidPdfError extends Error {
  override name = 'InvalidPdfError';
}

const MAX_PAGES = 60;

export async function pdfLines(bytes: Uint8Array, password?: string): Promise<string[]> {
  const { getDocument, PasswordResponses } = await pdfjs();
  // O pdf.js transfere (e esvazia) o buffer que recebe: passamos uma cópia.
  const task = getDocument({ data: bytes.slice(), password });
  try {
    let doc;
    try {
      doc = await task.promise;
    } catch (error) {
      const e = error as { name?: string; code?: number };
      if (e?.name === 'PasswordException') throw new PasswordNeededError(e.code === PasswordResponses.INCORRECT_PASSWORD);
      throw new InvalidPdfError('Não consegui ler este PDF. Ele pode estar corrompido.', { cause: error });
    }

    const lines: string[] = [];
    for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const pieces: TextPiece[] = content.items
        .filter((item): item is TextItem => 'str' in item)
        .map((item) => ({
          str: item.str,
          x: item.transform[4],
          y: item.transform[5],
          width: item.width,
          height: Math.hypot(item.transform[2], item.transform[3]) || item.height,
        }));
      lines.push(...piecesToLines(pieces));
      page.cleanup();
    }
    return lines;
  } finally {
    await task.destroy();
  }
}
