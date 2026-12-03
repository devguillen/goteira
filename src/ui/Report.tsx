import { useId, useRef, type KeyboardEvent } from 'react';
import { formatDate, formatDayMonth, formatMonthYear, type Day } from '../core/dates';
import { isSubscription } from '../core/insights';
import { formatBRL } from '../core/money';
import { CADENCE_LABEL, categoryLabel, type Analysis, type Installment, type Series } from '../core/recurrence';
import { Drips } from './Drips';
import { Chevron, External } from './icons';

export type Tab = 'assinaturas' | 'contas' | 'pix' | 'parcelas' | 'encerradas';

export const seriesDomId = (key: string) => `serie-${key.replace(/[^a-zA-Z0-9-]/g, '-')}`;

export function tabOf(s: Series): Tab {
  if (!s.active) return 'encerradas';
  if (s.transfer) return 'pix';
  if (s.variable) return 'contas';
  return 'assinaturas';
}

const TAB_LABEL: Record<Tab, string> = {
  assinaturas: 'Assinaturas e tarifas',
  contas: 'Contas da casa',
  pix: 'Pix que se repetem',
  parcelas: 'Parcelas',
  encerradas: 'Já pararam',
};

const PER: Record<string, string> = {
  semanal: 'por semana',
  quinzenal: 'a cada 15 dias',
  mensal: 'por mês',
  bimestral: 'a cada 2 meses',
  trimestral: 'a cada 3 meses',
  semestral: 'a cada 6 meses',
  anual: 'por ano',
};

interface Props {
  analysis: Analysis;
  tab: Tab;
  onTab: (tab: Tab) => void;
  next: Map<string, Day>;
  marked: Set<string>;
  onMark: (key: string) => void;
  expanded: string | null;
  onExpand: (key: string | null) => void;
}

export function Report({ analysis, tab, onTab, next, marked, onMark, expanded, onExpand }: Props) {
  const id = useId();
  const tabsRef = useRef<HTMLDivElement>(null);
  const groups: Record<Tab, number> = { assinaturas: 0, contas: 0, pix: 0, parcelas: analysis.installments.length, encerradas: 0 };
  for (const s of analysis.series) groups[tabOf(s)]++;
  const tabs = (Object.keys(TAB_LABEL) as Tab[]).filter((t) => groups[t] > 0 || t === 'assinaturas');

  const onKeyDown = (e: KeyboardEvent) => {
    const i = tabs.indexOf(tab);
    const target =
      e.key === 'ArrowRight' ? tabs[(i + 1) % tabs.length] : e.key === 'ArrowLeft' ? tabs[(i - 1 + tabs.length) % tabs.length] : e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs[tabs.length - 1] : null;
    if (!target) return;
    e.preventDefault();
    onTab(target);
    tabsRef.current?.querySelector<HTMLButtonElement>(`[data-tab="${target}"]`)?.focus();
  };

  const list = analysis.series.filter((s) => tabOf(s) === tab);

  return (
    <section aria-labelledby="titulo-relatorio" className="py-10">
      <h2 id="titulo-relatorio" className="text-[1.5rem] leading-tight font-bold tracking-[-0.01em]">
        Tudo que se repete
      </h2>

      <div ref={tabsRef} role="tablist" aria-label="Tipo de cobrança" className="mt-5 -mx-1 flex gap-1 overflow-x-auto px-1 pb-1" onKeyDown={onKeyDown}>
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            data-tab={t}
            id={`${id}-${t}`}
            aria-selected={tab === t}
            aria-controls={`${id}-painel`}
            tabIndex={tab === t ? 0 : -1}
            onClick={() => onTab(t)}
            className={`btn min-h-10 shrink-0 px-3.5 text-[0.95rem] ${tab === t ? 'bg-tinta text-papel' : 'btn-leve text-suave'}`}
          >
            {TAB_LABEL[t]}
            <span className={`tabular-nums ${tab === t ? 'opacity-75' : ''}`}>{groups[t]}</span>
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`${id}-painel`} aria-labelledby={`${id}-${tab}`} className="mt-4">
        {tab === 'parcelas' ? (
          <InstallmentList items={analysis.installments} />
        ) : list.length === 0 ? (
          <p className="py-8 text-suave">Nenhuma assinatura ou tarifa se repetiu neste extrato.</p>
        ) : (
          <ul className="zebra -mx-[var(--margem)]">
            {list.map((s) => (
              <SeriesRow
                key={s.key}
                series={s}
                analysis={analysis}
                next={next.get(s.key)}
                marked={marked.has(s.key)}
                onMark={isSubscription(s) && s.active ? () => onMark(s.key) : undefined}
                expanded={expanded === s.key}
                onExpand={() => onExpand(expanded === s.key ? null : s.key)}
              />
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

function SeriesRow({
  series: s,
  analysis,
  next,
  marked,
  onMark,
  expanded,
  onExpand,
}: {
  series: Series;
  analysis: Analysis;
  next?: Day;
  marked: boolean;
  onMark?: () => void;
  expanded: boolean;
  onExpand: () => void;
}) {
  const domId = seriesDomId(s.key);
  const status = s.active
    ? next
      ? `próxima em ${formatDayMonth(next)}`
      : CADENCE_LABEL[s.cadence]
    : `última em ${formatMonthYear(s.last)}`;

  return (
    <li id={domId} className="scroll-mt-24 px-[var(--margem)]">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 py-3.5 sm:grid-cols-[2.75rem_minmax(0,1.3fr)_minmax(0,1fr)_7rem_7rem] sm:gap-x-4">
        <div className="flex w-11 justify-center">
          {onMark ? (
            <label className="relative flex size-11 items-center justify-center" title="Vou cancelar">
              <input type="checkbox" checked={marked} onChange={onMark} className="size-5 accent-[var(--vermelho)]" aria-label={`Vou cancelar ${s.name}`} />
            </label>
          ) : null}
        </div>

        <div className="min-w-0">
          <button
            type="button"
            aria-expanded={expanded}
            aria-controls={`${domId}-detalhes`}
            onClick={onExpand}
            className={`group flex max-w-full items-center gap-1.5 text-left text-[1.05rem] leading-snug font-semibold ${marked ? 'text-suave line-through decoration-vermelho decoration-2' : ''}`}
          >
            <span className="truncate">{s.name}</span>
            <Chevron className={`shrink-0 text-suave transition-transform ${expanded ? 'rotate-180' : ''}`} />
          </button>
          <p className="truncate text-[0.875rem] text-suave">
            {categoryLabel(s.category)}, {status}
          </p>
        </div>

        <div className="col-span-3 row-start-2 pt-2 sm:col-span-1 sm:row-start-auto sm:pt-0">
          <Drips series={s} start={analysis.start} end={analysis.end} />
        </div>

        <p className="text-right sm:col-start-4 sm:row-start-1">
          <span className="block font-semibold tabular-nums">{formatBRL(s.amount)}</span>
          <span className="block text-[0.8rem] text-suave">{s.variable ? 'em média' : PER[s.cadence]}</span>
        </p>
        <p className="hidden text-right sm:block">
          <span className={`block font-semibold tabular-nums ${s.active ? '' : 'text-suave'}`}>{formatBRL(s.yearly, { round: true })}</span>
          <span className="block text-[0.8rem] text-suave">por ano</span>
        </p>
      </div>

      {expanded && <Details series={s} id={`${domId}-detalhes`} next={next} />}
    </li>
  );
}

function Details({ series: s, id, next }: { series: Series; id: string; next?: Day }) {
  const duplicate = new Set(s.duplicates.map((c) => c.id));
  const history = [...s.charges].reverse();
  return (
    <div id={id} className="grid gap-5 pb-5 sm:ml-[3.75rem] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] sm:gap-8">
      <div className="grid content-start gap-2.5 text-[0.95rem] leading-relaxed">
        <p>
          Cobra {CADENCE_LABEL[s.cadence]}, desde {formatMonthYear(s.first)}.
          {s.active && next ? ` A próxima deve cair em ${formatDate(next)}.` : ''}
          {!s.active ? ` Parou depois de ${formatDate(s.last)}.` : ''}
        </p>
        <p>
          {s.charges.length} cobranças somam {formatBRL(s.charges.reduce((sum, c) => sum + c.amount, 0))} no período do extrato.
        </p>
        {s.service?.tip && <p className="text-suave">{s.service.tip}</p>}
        {s.active && s.service?.cancel && (
          <p>
            <a className="link inline-flex items-center gap-1.5 font-semibold" href={s.service.cancel} target="_blank" rel="noreferrer noopener">
              Cancelar ou mudar o plano no site oficial
              <External className="shrink-0" />
            </a>
          </p>
        )}
        {s.active && !s.service?.cancel && !s.transfer && (
          <p className="text-suave">O cancelamento costuma ficar no app ou no site do serviço, em Conta ou Assinatura.</p>
        )}
      </div>
      <table className="w-full text-[0.9rem]">
        <caption className="sr-only">Cobranças de {s.name}</caption>
        <thead className="text-left text-[0.8rem] text-suave">
          <tr>
            <th scope="col" className="py-1 pr-3 font-medium">
              Data
            </th>
            <th scope="col" className="py-1 pr-3 font-medium">
              Como aparece no extrato
            </th>
            <th scope="col" className="py-1 text-right font-medium">
              Valor
            </th>
          </tr>
        </thead>
        <tbody>
          {history.slice(0, 14).map((c) => (
            <tr key={c.id} className="border-t border-faixa-borda/70">
              <td className="py-1.5 pr-3 whitespace-nowrap tabular-nums">{formatDate(c.day)}</td>
              <td className="max-w-0 truncate py-1.5 pr-3 text-suave" title={c.description}>
                {c.description}
              </td>
              <td className={`py-1.5 text-right whitespace-nowrap tabular-nums ${duplicate.has(c.id) ? 'font-semibold text-vermelho' : ''}`}>
                {formatBRL(c.amount)}
                {duplicate.has(c.id) && <span className="sr-only"> (cobrança em dobro)</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function InstallmentList({ items }: { items: Installment[] }) {
  return (
    <ul className="zebra -mx-[var(--margem)]">
      {items.map((i) => (
        <li key={i.key} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-[var(--margem)] py-3.5 sm:grid-cols-[2.75rem_minmax(0,1.3fr)_minmax(0,1fr)_7rem_7rem]">
          <span className="hidden sm:block" />
          <div className="min-w-0">
            <p className="truncate text-[1.05rem] font-semibold">{i.name}</p>
            <p className="text-[0.875rem] text-suave">
              Parcela {i.number} de {i.total}, termina em {formatMonthYear(i.ends)}
            </p>
          </div>
          <div aria-hidden="true" className="hidden h-2 overflow-hidden rounded-full bg-faixa-borda/50 sm:block">
            <div className="h-full bg-agua" style={{ width: `${(i.number / i.total) * 100}%` }} />
          </div>
          <p className="text-right">
            <span className="block font-semibold tabular-nums">{formatBRL(i.amount)}</span>
            <span className="block text-[0.8rem] text-suave">por mês</span>
          </p>
          <p className="col-span-2 text-[0.875rem] text-suave sm:col-span-1 sm:text-right">
            <span className="font-semibold text-tinta tabular-nums sm:block">{formatBRL(i.remaining)}</span> <span className="sm:block">faltam</span>
          </p>
        </li>
      ))}
    </ul>
  );
}
