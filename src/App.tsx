import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { todayDay } from './core/dates';
import { buildIcs } from './core/ics';
import { isSubscription, summarize, upcoming } from './core/insights';
import { analyze } from './core/recurrence';
import { Alerts } from './ui/Alerts';
import { download } from './ui/download';
import { Files } from './ui/Files';
import { Hero } from './ui/Hero';
import { Drop, Plus, Restart } from './ui/icons';
import { ACCEPT, Intake } from './ui/Intake';
import { PasswordDialog } from './ui/PasswordDialog';
import { Report, seriesDomId, tabOf, type Tab } from './ui/Report';
import { Savings } from './ui/Savings';
import { useStatements } from './ui/useStatements';

export default function App() {
  const { files, transactions, addFiles, submitPassword, loadSample, skip, remove, toggleInvert, clear } = useStatements();
  const [marked, setMarked] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState<Tab>('assinaturas');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const more = useRef<HTMLInputElement>(null);

  const analysis = useMemo(() => (transactions.length ? analyze(transactions) : null), [transactions]);
  const summary = useMemo(() => (analysis ? summarize(analysis) : null), [analysis]);
  const today = todayDay();
  const next = useMemo(
    () => new Map((analysis ? upcoming(analysis.series, today, 400) : []).map((x) => [x.series.key, x.day])),
    [analysis, today],
  );

  const waiting = files.find((f) => f.status === 'senha');
  const reading = files.some((f) => f.status === 'lendo');
  const ready = files.filter((f) => f.status === 'pronto');

  // Arrastar o arquivo para qualquer lugar da janela.
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes('Files');
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth++;
      setDragging(true);
    };
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const over = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const list = [...(e.dataTransfer?.files ?? [])];
      if (list.length) void addFiles(list);
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, [addFiles]);

  const toggleMark = useCallback((key: string) => {
    setMarked((current) => {
      const copy = new Set(current);
      if (copy.has(key)) copy.delete(key);
      else copy.add(key);
      return copy;
    });
  }, []);

  const show = useCallback(
    (key: string) => {
      const s = analysis?.series.find((x) => x.key === key);
      if (!s) return;
      setTab(tabOf(s));
      setExpanded(key);
      requestAnimationFrame(() => {
        const row = document.getElementById(seriesDomId(key));
        row?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
        row?.querySelector<HTMLButtonElement>('button[aria-expanded]')?.focus({ preventScroll: true });
      });
    },
    [analysis],
  );

  const markedSeries = analysis ? analysis.series.filter((s) => marked.has(s.key) && s.active) : [];

  const exportCalendar = () => {
    if (!analysis) return;
    const items = upcoming(analysis.series.filter(isSubscription), today, 400).map(({ series, day }) => ({
      series,
      day,
      cancel: marked.has(series.key),
    }));
    const cancelling = items.some((i) => i.cancel);
    const chosen = cancelling ? items.filter((i) => i.cancel) : items;
    download(buildIcs(chosen), cancelling ? 'goteira-cancelar.ics' : 'goteira-cobrancas.ics', 'text/calendar;charset=utf-8');
  };

  const startOver = () => {
    clear();
    setMarked(new Set());
    setExpanded(null);
    setTab('assinaturas');
  };

  return (
    <div className="min-h-dvh px-1.5 pt-3 pb-10 sm:px-6 sm:pt-8">
      <main className="formulario mx-auto max-w-[58rem]">
        <div>
          <header className="flex items-center justify-between gap-3 py-4 sm:py-7">
            <p className="flex items-center gap-2 text-[1.15rem] font-bold tracking-[-0.01em]">
              <Drop className="text-agua" width="1.25em" height="1.25em" />
              Goteira
            </p>
            {analysis && (
              <div className="flex gap-1">
                <button type="button" className="btn btn-leve min-h-11 px-3" onClick={() => more.current?.click()}>
                  <Plus />
                  <span className="max-sm:sr-only">Mais um extrato</span>
                </button>
                <button type="button" className="btn btn-leve min-h-11 px-3" onClick={startOver}>
                  <Restart />
                  <span className="max-sm:sr-only">Começar de novo</span>
                </button>
                <input
                  ref={more}
                  data-testid="file-input"
                  type="file"
                  multiple
                  accept={ACCEPT}
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={(e) => {
                    const list = [...(e.target.files ?? [])];
                    e.target.value = '';
                    if (list.length) void addFiles(list);
                  }}
                />
              </div>
            )}
          </header>

          {!analysis && (
            <div className="pt-6 pb-14 sm:pt-10">
              <Intake onFiles={(list) => void addFiles(list)} onSample={loadSample} />
              {(reading || files.length > 0) && (
                <Files files={files} onRemove={remove} onInvert={toggleInvert} />
              )}
            </div>
          )}

          {analysis && summary && (
            <>
              <div className="pt-6 sm:pt-10">
                <Hero analysis={analysis} summary={summary} files={ready.length} />
              </div>
              <div className="picote" />
              <Alerts alerts={summary.alerts} onShow={show} />
              <div className="picote" />
              {/* A barra de economia só acompanha a rolagem enquanto o relatório está na tela. */}
              <div>
                <Report
                  analysis={analysis}
                  tab={tab}
                  onTab={setTab}
                  next={next}
                  marked={marked}
                  onMark={toggleMark}
                  expanded={expanded}
                  onExpand={setExpanded}
                />
                <Savings marked={markedSeries} onCalendar={exportCalendar} />
              </div>
              <div className="picote" />
              <Files files={files} onRemove={remove} onInvert={toggleInvert} />
            </>
          )}
        </div>
      </main>

      <footer className="mx-auto mt-6 max-w-[58rem] px-4 text-center text-[0.875rem] text-suave">
        Código aberto, feito por Gabriel C. Guillen.{' '}
        <a className="link" href="https://github.com/devguillen/goteira">
          Ver no GitHub
        </a>
      </footer>

      {dragging && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 grid place-items-center bg-[rgb(8_12_8/0.45)] p-6">
          <p className="rounded-xl bg-papel px-8 py-6 text-[1.25rem] font-semibold shadow-alta">Solte para ler o extrato</p>
        </div>
      )}

      {waiting && (
        <PasswordDialog
          key={`${waiting.id}-${waiting.passwordIncorrect}`}
          fileName={waiting.name}
          incorrect={!!waiting.passwordIncorrect}
          onSubmit={(password) => submitPassword(waiting, password)}
          onCancel={() => skip(waiting.id)}
        />
      )}
    </div>
  );
}
