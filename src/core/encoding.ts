/**
 * Muitos bancos brasileiros ainda exportam em Windows-1252 (o "ANSI" do
 * Windows). Lido como UTF-8, "TARIFA MANUTENÇÃO" vira "TARIFA MANUTEN��O".
 * Tentamos UTF-8 estrito primeiro e, se algum byte não fizer sentido,
 * caímos para Windows-1252, que aceita qualquer sequência.
 */
export function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3));
  }
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}
