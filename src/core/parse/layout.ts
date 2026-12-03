/**
 * Monta linhas de texto a partir dos pedaços posicionados que o pdf.js
 * devolve. Um PDF não tem "linhas": tem trechos soltos com coordenadas.
 * Juntamos os trechos com a mesma altura na página, em ordem da esquerda
 * para a direita.
 *
 * Faturas em duas colunas (comum em Itaú e Santander) põem dois lançamentos
 * na mesma altura. Quando um trecho começa com uma data depois de um
 * espaço grande, ele abre uma linha nova.
 */

export interface TextPiece {
  str: string;
  /** Canto inferior esquerdo, em pontos, com y crescendo para cima. */
  x: number;
  y: number;
  width: number;
  /** Altura da fonte. */
  height: number;
}

const STARTS_WITH_DATE = /^\d{1,2}(\/\d{1,2}|\s*(JAN|FEV|MAR|ABR|MAI|JUN|JUL|AGO|SET|OUT|NOV|DEZ)\b)/i;

export function piecesToLines(pieces: TextPiece[]): string[] {
  const items = pieces.filter((p) => p.str.trim() !== '').sort((a, b) => b.y - a.y || a.x - b.x);

  const rows: TextPiece[][] = [];
  for (const item of items) {
    const row = rows[rows.length - 1];
    const tolerance = Math.max(2, item.height * 0.45);
    if (row && Math.abs(row[0].y - item.y) <= tolerance) row.push(item);
    else rows.push([item]);
  }

  const lines: string[] = [];
  for (const row of rows) {
    row.sort((a, b) => a.x - b.x);
    let line = '';
    let end = -Infinity;
    for (const item of row) {
      const gap = item.x - end;
      const text = item.str.replace(/\s+/g, ' ');
      if (line && gap > item.height * 2.5 && STARTS_WITH_DATE.test(text.trim())) {
        lines.push(line.trim());
        line = '';
      } else if (line && gap > item.height * 0.15 && !line.endsWith(' ') && !text.startsWith(' ')) {
        line += ' ';
      }
      line += text;
      end = item.x + item.width;
    }
    if (line.trim()) lines.push(line.replace(/\s+/g, ' ').trim());
  }
  return lines;
}
