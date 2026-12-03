import { describe, expect, it } from 'vitest';
import { piecesToLines, type TextPiece } from './layout';

const piece = (str: string, x: number, y: number, height = 9): TextPiece => ({ str, x, y, width: str.length * height * 0.5, height });

describe('piecesToLines', () => {
  it('junta trechos na mesma altura, da esquerda para a direita, mesmo fora de ordem', () => {
    const lines = piecesToLines([
      piece('44,90', 300, 700),
      piece('05/11', 40, 700.6),
      piece('NETFLIX.COM', 90, 699.8),
      piece('06/11', 40, 688),
      piece('UBER *TRIP', 90, 688),
      piece('12,00', 300, 688),
    ]);
    expect(lines).toEqual(['05/11 NETFLIX.COM 44,90', '06/11 UBER *TRIP 12,00']);
  });

  it('separa as duas colunas de uma fatura', () => {
    const lines = piecesToLines([
      piece('05/11', 40, 700),
      piece('NETFLIX.COM', 80, 700),
      piece('44,90', 230, 700),
      piece('07 NOV', 320, 700),
      piece('SPOTIFY', 370, 700),
      piece('21,90', 520, 700),
    ]);
    expect(lines).toEqual(['05/11 NETFLIX.COM 44,90', '07 NOV SPOTIFY 21,90']);
  });

  it('não insere espaço no meio de uma palavra quebrada em dois trechos', () => {
    const a = piece('NETF', 80, 700);
    const b = { ...piece('LIX', 80 + a.width + 0.3, 700) };
    expect(piecesToLines([a, b])).toEqual(['NETFLIX']);
  });
});
