import { useId, useRef } from 'react';
import { FileIcon, Shield } from './icons';

export const ACCEPT = '.ofx,.qfx,.csv,.txt,.pdf,application/pdf,text/csv,application/x-ofx';

/** Primeira tela: o que o app faz, onde soltar o arquivo e como conseguir um. */
export function Intake({ onFiles, onSample }: { onFiles: (files: File[]) => void; onSample: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const hint = useId();

  return (
    <section aria-labelledby="titulo-inicio">
      <h1 id="titulo-inicio" className="max-w-[17ch] text-[2.4rem] leading-[1.02] font-bold tracking-[-0.025em] text-balance sm:text-[3.4rem]">
        Quanto pinga da sua conta todo mês?
      </h1>
      <p className="mt-5 max-w-[56ch] text-[1.075rem] leading-relaxed text-suave">
        O Goteira lê o extrato do banco ou a fatura do cartão e separa o que se repete: assinaturas, tarifas, seguros e
        parcelas. Mostra quanto isso custa por ano, o que subiu de preço, o que cobrou duas vezes e onde cancelar.
      </p>

      <div className="sangra mt-9 bg-faixa px-[var(--recuo)] py-7 sm:py-9">
        <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:gap-6">
          <button type="button" className="btn btn-primario min-h-13 px-6 text-[1.05rem]" aria-describedby={hint} onClick={() => input.current?.click()}>
            <FileIcon />
            Escolher extrato ou fatura
          </button>
          <p id={hint} className="text-[0.95rem] leading-snug text-suave">
            ou arraste para cá. OFX, CSV ou o PDF da fatura;
            <br className="hidden sm:inline" /> pode ser mais de um arquivo.
          </p>
        </div>
        <input
          ref={input}
          data-testid="file-input"
          type="file"
          multiple
          accept={ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = '';
            if (files.length) onFiles(files);
          }}
        />
        <p className="mt-6 flex items-start gap-2.5 text-[0.95rem] leading-snug">
          <Shield className="mt-px shrink-0 text-agua" />
          <span>
            O arquivo é lido aqui, no seu navegador. Nada é enviado nem guardado, e funciona até sem internet.
          </span>
        </p>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" className="btn btn-contorno" onClick={onSample}>
          Ver com um extrato de exemplo
        </button>
        <span className="text-[0.95rem] text-suave">13 meses de uma pessoa fictícia, para ver como funciona.</span>
      </div>

      <details className="group mt-10 border-t border-linha pt-6">
        <summary className="text-[1.05rem] font-semibold marker:text-suave">Como tirar o arquivo do banco</summary>
        <div className="mt-4 grid max-w-[62ch] gap-4 leading-relaxed text-suave">
          <p>
            <strong className="font-semibold text-tinta">OFX é o melhor formato.</strong> No internet banking ou no app,
            abra o extrato e procure Exportar, Salvar ou Baixar. Alguns bancos chamam o OFX de “Money” ou de “arquivo para
            gerenciador financeiro”.
          </p>
          <p>
            <strong className="font-semibold text-tinta">CSV também serve.</strong> Se o banco só oferecer Excel, escolha a
            opção CSV quando houver.
          </p>
          <p>
            <strong className="font-semibold text-tinta">Fatura do cartão:</strong> o PDF que chega por e-mail ou fica no
            app funciona. Se tiver senha, o Goteira pergunta.
          </p>
          <p>
            <strong className="font-semibold text-tinta">Quanto mais meses, melhor.</strong> Com três meses já aparece o que
            é mensal; com mais de um ano, até o que cobra uma vez por ano. Dá para soltar vários arquivos de uma vez,
            inclusive de bancos diferentes.
          </p>
        </div>
      </details>
    </section>
  );
}
