import { useEffect, useRef, type ReactNode } from 'react';
import { Close } from './icons';

/** Diálogo nativo (<dialog>): foco preso dentro, Esc fecha, fundo inerte. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="m-auto w-[min(30rem,calc(100vw-2rem))] rounded-xl bg-papel p-0 text-tinta shadow-alta backdrop:bg-[rgb(8_12_8/0.55)]"
    >
      <div className="p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-[1.3rem] leading-tight font-bold">{title}</h2>
          <button type="button" aria-label="Fechar" className="btn btn-leve -mt-1 -mr-2 min-h-9 px-2" onClick={onClose}>
            <Close />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
