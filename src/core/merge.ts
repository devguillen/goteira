import { normalizeText } from './merchant';
import type { Transaction } from './types';

/**
 * Junta lançamentos de vários arquivos. Extratos exportados em períodos que
 * se sobrepõem (outubro a dezembro e depois novembro a janeiro) repetem os
 * mesmos lançamentos; uma cobrança feita duas vezes no mesmo dia, dentro
 * do mesmo arquivo, é real e fica.
 *
 * Para cada lançamento igual (dia, valor, descrição), vale a maior
 * quantidade que algum arquivo sozinho tem.
 */
export function mergeTransactions(files: Transaction[][]): Transaction[] {
  const kept = new Map<string, Transaction[]>();
  for (const list of files) {
    const local = new Map<string, Transaction[]>();
    for (const t of list) {
      const key = `${t.day}|${t.amount}|${normalizeText(t.description)}`;
      local.set(key, [...(local.get(key) ?? []), t]);
    }
    for (const [key, items] of local) {
      const current = kept.get(key) ?? [];
      if (items.length > current.length) kept.set(key, [...current, ...items.slice(current.length)]);
    }
  }
  return [...kept.values()].flat().sort((a, b) => a.day - b.day || a.id.localeCompare(b.id));
}
