import type { LoadedFile } from './useStatements';
import { Close, FileIcon, Swap, Warning } from './icons';

const FORMAT: Record<string, string> = { ofx: 'OFX', csv: 'CSV', pdf: 'PDF' };

function describe(file: LoadedFile): string {
  switch (file.status) {
    case 'lendo':
      return 'Lendo…';
    case 'senha':
      return 'Esperando a senha';
    case 'erro':
      return file.error ?? 'Não consegui ler este arquivo.';
    case 'vazio':
      return 'Nenhum lançamento encontrado.';
    case 'pronto': {
      const n = file.parsed!.transactions.length;
      return `${n.toLocaleString('pt-BR')} lançamentos${file.sample ? '' : `, ${FORMAT[file.parsed!.format]}`}`;
    }
  }
}

/** Os arquivos lidos, com o que deu errado em cada um e o ajuste de sinal. */
export function Files({
  files,
  onRemove,
  onInvert,
}: {
  files: LoadedFile[];
  onRemove: (id: string) => void;
  onInvert: (id: string) => void;
}) {
  return (
    <section aria-labelledby="titulo-arquivos" className="py-10">
      <h2 id="titulo-arquivos" className="text-[1.2rem] font-bold">
        Arquivos lidos
      </h2>
      <ul className="mt-4 grid gap-3">
        {files.map((f) => {
          const warnings = f.parsed?.warnings ?? [];
          const problem = f.status === 'erro' || f.status === 'vazio';
          return (
            <li key={f.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1">
              <FileIcon className={`mt-0.5 ${problem ? 'text-vermelho' : 'text-suave'}`} />
              <div className="min-w-0">
                <p className="truncate font-semibold">{f.name}</p>
                <p className={`text-[0.9rem] ${problem ? 'text-vermelho' : 'text-suave'}`} aria-live="polite">
                  {describe(f)}
                </p>
                {[...warnings, ...(f.parsed?.flipped ? ['Lido como fatura de cartão: as compras entraram como gastos.'] : [])].map((w) => (
                  <p key={w} className="mt-1 flex items-start gap-1.5 text-[0.875rem] text-suave">
                    <Warning className="mt-0.5 shrink-0" /> {w}
                  </p>
                ))}
                {f.status === 'pronto' && !f.sample && (
                  <label className="mt-2 inline-flex items-center gap-2 text-[0.9rem]">
                    <input type="checkbox" className="size-4 accent-[var(--tinta)]" checked={f.invert} onChange={() => onInvert(f.id)} />
                    <Swap className="text-suave" />
                    Inverter entradas e saídas deste arquivo
                  </label>
                )}
              </div>
              <button type="button" className="btn btn-leve min-h-10 px-2.5" aria-label={`Tirar ${f.name}`} onClick={() => onRemove(f.id)}>
                <Close />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
