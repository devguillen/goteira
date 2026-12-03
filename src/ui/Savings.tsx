import { formatBRL } from '../core/money';
import type { Series } from '../core/recurrence';
import { Calendar } from './icons';

/**
 * Barra que acompanha a rolagem: quanto sobra por ano com o que você marcou
 * para cancelar, e o botão que leva os lembretes para o calendário.
 */
export function Savings({ marked, onCalendar }: { marked: Series[]; onCalendar: () => void }) {
  const yearly = marked.reduce((sum, s) => sum + s.yearly, 0);
  const message = marked.length
    ? `Cancelando ${marked.length === 1 ? marked[0].name : `${marked.length} cobranças`}, sobram ${formatBRL(yearly, { round: true })} por ano.`
    : 'Marque o que você vai cancelar para ver quanto sobra.';

  return (
    <div className="sticky bottom-0 z-10 -mx-[var(--margem)] border-t border-faixa-borda bg-papel/95 px-[var(--margem)] py-3 backdrop-blur supports-[backdrop-filter]:bg-papel/85">
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
        <p role="status" className={`text-[1.02rem] leading-snug ${marked.length ? 'font-semibold' : 'text-suave'}`}>
          {message}
        </p>
        <button type="button" className="btn btn-contorno min-h-10" onClick={onCalendar}>
          <Calendar />
          {marked.length ? 'Lembretes para cancelar' : 'Lembretes no calendário'}
        </button>
      </div>
    </div>
  );
}
