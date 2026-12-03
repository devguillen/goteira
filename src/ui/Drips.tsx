import { fromDay, toDay, type Day } from '../core/dates';
import { addMonths, type Series } from '../core/recurrence';

/**
 * Linha do tempo de uma cobrança: um pingo por cobrança, na data em que
 * caiu, sobre a régua dos meses do extrato. Cobrança em dobro sai em
 * vermelho. Dá para ver de relance o ritmo, o mês que falhou e quando parou.
 */
export function Drips({ series, start, end }: { series: Series; start: Day; end: Day }) {
  const span = Math.max(1, end - start);
  const at = (day: Day) => `${(((day - start) / span) * 100).toFixed(2)}%`;

  const ticks: Day[] = [];
  const first = fromDay(start);
  for (let d = addMonths(toDay(first.year, first.month, 1) as Day, 1); d <= end; d = addMonths(d, 1)) ticks.push(d);

  const duplicate = new Set(series.duplicates.map((c) => c.id));
  const maxAmount = Math.max(...series.charges.map((c) => c.amount));

  return (
    <div aria-hidden="true" className="relative mx-1.5 h-6 border-b border-faixa-borda">
      {ticks.map((d) => (
        <span key={d} className="absolute -bottom-1 h-2 w-px bg-faixa-borda" style={{ left: at(d) }} />
      ))}
      {series.charges.map((c) => {
        const size = 6 + 4 * Math.sqrt(c.amount / maxAmount);
        const color = duplicate.has(c.id) ? 'bg-vermelho' : series.active ? 'bg-agua' : 'bg-suave';
        return (
          <span
            key={c.id}
            className={`absolute bottom-[3px] -translate-x-1/2 rotate-135 rounded-[50%_50%_50%_0] ${color}`}
            style={{ left: at(c.day), width: size, height: size }}
          />
        );
      })}
    </div>
  );
}
