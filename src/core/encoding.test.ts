import { describe, expect, it } from 'vitest';
import { decodeText } from './encoding';

describe('decodeText', () => {
  it('UTF-8, com e sem BOM', () => {
    const text = 'TARIFA MANUTENÇÃO';
    const utf8 = new TextEncoder().encode(text);
    expect(decodeText(utf8)).toBe(text);
    expect(decodeText(new Uint8Array([0xef, 0xbb, 0xbf, ...utf8]))).toBe(text);
  });

  it('Windows-1252, como muitos bancos exportam', () => {
    // "MANUTENÇÃO" em Windows-1252: Ç = 0xC7, Ã = 0xC3
    const bytes = new Uint8Array([...'MANUTEN'].map((c) => c.charCodeAt(0)).concat([0xc7, 0xc3, 0x4f]));
    expect(decodeText(bytes)).toBe('MANUTENÇÃO');
  });
});
