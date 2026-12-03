import { formatDayMonth, formatMonthYear, fromDay } from '../core/dates';
import type { Summary } from '../core/insights';
import { formatBRL } from '../core/money';
import type { Analysis } from '../core/recurrence';

const plural = (n: number, one: string, many: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`;

function period(analysis: Analysis): string {
  const a = fromDay(analysis.start);
  const b = fromDay(analysis.end);
  if (a.year === b.year) return `de ${formatDayMonth(analysis.start)} a ${formatDayMonth(analysis.end)} de ${b.year}`;
  return `de ${formatMonthYear(analysis.start)} a ${formatMonthYear(analysis.end)}`;
}

/** O número que importa: quanto as assinaturas custam por ano. */
export function Hero({ analysis, summary, files }: { analysis: Analysis; summary: Summary; files: number }) {
  const { subscriptions, bills, transfers } = summary;
  const others = [
    bills.count ? `${formatBRL(bills.monthly)} por mês em contas da casa e telefone` : '',
    transfers.count ? `${formatBRL(transfers.monthly)} em Pix que se repetem` : '',
  ].filter(Boolean);

  return (
    <section aria-labelledby="titulo-total" className="pb-10">
      <h1 id="titulo-total" className="text-[1.25rem] font-semibold sm:text-[1.4rem]">
        {subscriptions.count ? 'Suas assinaturas e tarifas custam' : 'Nenhuma assinatura encontrada'}
      </h1>
      {subscriptions.count > 0 && (
        <>
          <p className="mt-4 flex flex-wrap items-end gap-x-4 gap-y-1">
            <span className="sr-only">{formatBRL(subscriptions.yearly, { round: true })} por ano</span>
            <span aria-hidden="true" className="flex items-start gap-2 text-vermelho sm:gap-3">
              <span className="mt-[0.2em] text-[clamp(1.4rem,5vw,2.6rem)] font-semibold">R$</span>
              <span key={subscriptions.yearly} className="numero-pontos imprimindo text-[clamp(3.8rem,19vw,9rem)]">
                {formatBRL(subscriptions.yearly, { round: true }).replace(/^R\$\s*/, '')}
              </span>
            </span>
            <span aria-hidden="true" className="pb-[0.1em] text-[1.6rem] font-semibold text-vermelho sm:text-[2rem]">
              por ano
            </span>
          </p>
          <p className="mt-5 max-w-[60ch] text-[1.1rem] leading-relaxed">
            São {formatBRL(subscriptions.monthly)} por mês em {plural(subscriptions.count, 'cobrança que se repete', 'cobranças que se repetem')}.
            {others.length > 0 && <span className="text-suave"> Fora isso, {others.join(' e ')}.</span>}
          </p>
        </>
      )}
      {subscriptions.count === 0 && (
        <p className="mt-4 max-w-[60ch] text-[1.1rem] leading-relaxed text-suave">
          Nada se repetiu com ritmo e valor regulares. Com poucos meses de extrato isso é comum: tente um período maior,
          de pelo menos três meses.
        </p>
      )}
      <p className="mt-4 text-[0.95rem] text-suave">
        {plural(analysis.transactionCount, 'lançamento', 'lançamentos')} {period(analysis)}, em{' '}
        {plural(files, 'arquivo', 'arquivos')}.
      </p>
    </section>
  );
}
