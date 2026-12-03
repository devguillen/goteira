import type { Alert, AlertKind } from '../core/insights';
import { formatBRL } from '../core/money';

const STAKE: Record<AlertKind, string> = {
  duplicate: 'cobrado a mais',
  new: 'por ano',
  increase: 'a mais por ano',
  bank: 'por ano',
  overlap: 'por ano',
  small: 'por ano',
};

/** Os achados, do mais urgente (cobrou duas vezes) ao mais sutil (cobranças pequenas). */
export function Alerts({ alerts, onShow }: { alerts: Alert[]; onShow: (key: string) => void }) {
  if (!alerts.length) return null;
  return (
    <section aria-labelledby="titulo-alertas" className="py-10">
      <h2 id="titulo-alertas" className="text-[1.5rem] leading-tight font-bold tracking-[-0.01em]">
        O que merece atenção
      </h2>
      <ol className="mt-6 grid gap-0 border-t border-linha">
        {alerts.map((alert) => (
          <li key={`${alert.kind}-${alert.keys.join()}-${alert.title}`} className="grid gap-x-6 gap-y-2 border-b border-linha py-5 sm:grid-cols-[1fr_auto]">
            <div className="min-w-0">
              <h3 className="text-[1.1rem] leading-snug font-semibold">{alert.title}</h3>
              <p className="mt-1.5 max-w-[62ch] leading-relaxed text-suave">{alert.detail}</p>
              {alert.keys.length === 1 && (
                <button type="button" className="link mt-2 text-[0.95rem]" onClick={() => onShow(alert.keys[0])}>
                  Ver as cobranças
                </button>
              )}
            </div>
            <p className="text-vermelho sm:text-right">
              <span className="block text-[1.35rem] font-semibold tabular-nums">{formatBRL(alert.amount, { round: alert.kind !== 'duplicate' })}</span>
              <span className="text-[0.9rem]">{STAKE[alert.kind]}</span>
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
