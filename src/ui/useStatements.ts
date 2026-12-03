import { useCallback, useMemo, useReducer } from 'react';
import { todayDay } from '../core/dates';
import { mergeTransactions } from '../core/merge';
import { buildSample } from '../core/sample';
import type { ParsedStatement, Transaction } from '../core/types';
import { PasswordNeededError } from '../engine/pdfText';
import { readStatement } from '../engine/read';

/**
 * Os arquivos que a pessoa trouxe e o que foi lido de cada um. Tudo fica só
 * na memória desta aba: fechar a página apaga.
 */

export type FileStatus = 'lendo' | 'senha' | 'pronto' | 'vazio' | 'erro';

export interface LoadedFile {
  id: string;
  name: string;
  status: FileStatus;
  /** Guardados só enquanto falta a senha. */
  bytes?: Uint8Array;
  passwordIncorrect?: boolean;
  parsed?: ParsedStatement;
  /** A pessoa pediu para inverter entradas e saídas deste arquivo. */
  invert: boolean;
  error?: string;
  sample?: boolean;
}

type Action =
  | { type: 'add'; file: LoadedFile }
  | { type: 'parsed'; id: string; parsed: ParsedStatement }
  | { type: 'password'; id: string; incorrect: boolean }
  | { type: 'retry'; id: string }
  | { type: 'error'; id: string; message: string }
  | { type: 'remove'; id: string }
  | { type: 'invert'; id: string }
  | { type: 'clear' };

function reducer(files: LoadedFile[], action: Action): LoadedFile[] {
  const update = (id: string, change: (f: LoadedFile) => LoadedFile) => files.map((f) => (f.id === id ? change(f) : f));
  switch (action.type) {
    case 'add':
      return [...files.filter((f) => !(action.file.sample && f.sample)), action.file];
    case 'parsed':
      return update(action.id, (f) => ({
        ...f,
        bytes: undefined,
        parsed: action.parsed,
        status: action.parsed.transactions.length ? 'pronto' : 'vazio',
      }));
    case 'password':
      return update(action.id, (f) => ({ ...f, status: 'senha', passwordIncorrect: action.incorrect }));
    case 'retry':
      return update(action.id, (f) => ({ ...f, status: 'lendo' }));
    case 'error':
      return update(action.id, (f) => ({ ...f, bytes: undefined, status: 'erro', error: action.message }));
    case 'remove':
      return files.filter((f) => f.id !== action.id);
    case 'invert':
      return update(action.id, (f) => ({ ...f, invert: !f.invert }));
    case 'clear':
      return [];
  }
}

let counter = 0;
const newId = () => `arquivo-${++counter}`;

export function useStatements() {
  const [files, dispatch] = useReducer(reducer, []);

  const read = useCallback(async (id: string, name: string, bytes: Uint8Array, password?: string) => {
    try {
      dispatch({ type: 'parsed', id, parsed: await readStatement(name, bytes, password) });
    } catch (error) {
      if (error instanceof PasswordNeededError) dispatch({ type: 'password', id, incorrect: error.incorrect });
      else dispatch({ type: 'error', id, message: error instanceof Error ? error.message : 'Não consegui ler este arquivo.' });
    }
  }, []);

  const addFiles = useCallback(
    async (list: File[]) => {
      for (const file of list) {
        const id = newId();
        let bytes: Uint8Array;
        try {
          bytes = new Uint8Array(await file.arrayBuffer());
        } catch {
          dispatch({ type: 'add', file: { id, name: file.name, status: 'erro', invert: false, error: 'O navegador não deixou abrir este arquivo.' } });
          continue;
        }
        // Se a fatura pedir senha, os bytes ficam guardados até a pessoa digitar.
        dispatch({ type: 'add', file: { id, name: file.name, status: 'lendo', invert: false, bytes } });
        await read(id, file.name, bytes);
      }
    },
    [read],
  );

  const submitPassword = useCallback(
    (file: LoadedFile, password: string) => {
      if (!file.bytes) return;
      dispatch({ type: 'retry', id: file.id });
      void read(file.id, file.name, file.bytes, password);
    },
    [read],
  );

  const loadSample = useCallback(() => {
    const transactions = buildSample(todayDay());
    dispatch({
      type: 'add',
      file: {
        id: 'exemplo',
        name: 'Extrato de exemplo (13 meses)',
        status: 'pronto',
        invert: false,
        sample: true,
        parsed: { format: 'csv', transactions, flipped: false, warnings: [] },
      },
    });
  }, []);

  const transactions: Transaction[] = useMemo(
    () =>
      mergeTransactions(
        files
          .filter((f) => f.status === 'pronto' && f.parsed)
          .map((f) => (f.invert ? f.parsed!.transactions.map((t) => ({ ...t, amount: -t.amount })) : f.parsed!.transactions)),
      ),
    [files],
  );

  return {
    files,
    transactions,
    addFiles,
    submitPassword,
    loadSample,
    skip: (id: string) => dispatch({ type: 'remove', id }),
    remove: (id: string) => dispatch({ type: 'remove', id }),
    toggleInvert: (id: string) => dispatch({ type: 'invert', id }),
    clear: () => dispatch({ type: 'clear' }),
  };
}
