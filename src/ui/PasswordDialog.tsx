import { useId, useState } from 'react';
import { Dialog } from './Dialog';
import { Lock } from './icons';

/**
 * Faturas em PDF costumam vir com senha (muitas vezes os primeiros dígitos
 * do CPF). A senha só serve para abrir o arquivo aqui no navegador.
 */
export function PasswordDialog({
  fileName,
  incorrect,
  onSubmit,
  onCancel,
}: {
  fileName: string;
  incorrect: boolean;
  onSubmit: (password: string) => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState('');
  const id = useId();
  return (
    <Dialog title="Esta fatura tem senha" onClose={onCancel}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value) onSubmit(value);
        }}
      >
        <p className="leading-relaxed text-suave">
          <strong className="font-semibold text-tinta">{fileName}</strong> está protegido. Os bancos costumam usar os
          primeiros dígitos do CPF como senha; o e-mail da fatura diz qual é.
        </p>
        <label htmlFor={id} className="mt-5 mb-1.5 block text-sm font-semibold">
          Senha do PDF
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-suave" />
          <input
            id={id}
            type="password"
            className="campo pl-11"
            autoFocus
            autoComplete="off"
            value={value}
            aria-invalid={incorrect}
            aria-describedby={incorrect ? `${id}-erro` : undefined}
            onChange={(e) => setValue(e.target.value)}
          />
        </div>
        {incorrect && (
          <p id={`${id}-erro`} className="mt-2 text-sm text-vermelho">
            Senha incorreta. Tente de novo.
          </p>
        )}
        <p className="mt-3 text-sm text-suave">A senha não é guardada nem enviada para lugar nenhum.</p>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <button type="button" className="btn btn-leve" onClick={onCancel}>
            Pular este arquivo
          </button>
          <button type="submit" className="btn btn-primario" disabled={!value}>
            Abrir fatura
          </button>
        </div>
      </form>
    </Dialog>
  );
}
