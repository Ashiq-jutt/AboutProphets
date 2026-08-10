import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';
import { useSite } from '../lib/site.jsx';
import { useTitle } from '../lib/hooks.js';
import { PageTitle } from '../components/common.jsx';

const LIMIT = 400;
const ARABIC = /[؀-ۿ]/;

/** Wrap query terms in <mark> without ever injecting HTML from the data. */
function Highlight({ text, terms }) {
  if (!terms.length) return text;
  const pattern = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  // split() with a capture group puts the matches at the odd indexes — that
  // alone identifies them, so never call pattern.test() here (a /g regex keeps
  // lastIndex between calls and would mark every other hit).
  return text.split(pattern).map((part, i) =>
    i % 2 === 1 ? <mark key={i}>{part}</mark> : <span key={i}>{part}</span>
  );
}

export default function Search() {
  const { t } = useI18n();
  const { books } = useSite();
  const [params, setParams] = useSearchParams();

  const [query, setQuery] = useState(params.get('q') ?? '');
  const [scope, setScope] = useState(params.get('in') ?? 'all');
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState('idle'); // idle | running | done
  const [progress, setProgress] = useState({ done: 0, total: 0 });

  const workerRef = useRef(null);
  const requestRef = useRef(0);

  useTitle(`${t('search.title')} — ${t('siteName')}`);

  useEffect(() => {
    const worker = new Worker(new URL('../workers/search.worker.js', import.meta.url), { type: 'module' });
    workerRef.current = worker;

    worker.onmessage = (e) => {
      const msg = e.data;
      if (msg.requestId !== requestRef.current) return; // a newer search superseded this one
      if (msg.type === 'partial') {
        setResults((prev) => [...prev, ...msg.hits]);
        setProgress({ done: msg.done, total: msg.totalBooks });
      } else if (msg.type === 'done') {
        setStatus('done');
      }
    };

    return () => worker.terminate();
  }, []);

  const searchable = useMemo(() => books.filter((b) => b.available), [books]);

  const run = useCallback(
    (q, target) => {
      const worker = workerRef.current;
      if (!worker) return;
      const trimmed = q.trim();
      if (trimmed.length < 2) {
        setResults([]);
        setStatus('idle');
        return;
      }
      const list = target === 'all' ? searchable.map((b) => b.slug) : [target];
      requestRef.current += 1;
      setResults([]);
      setStatus('running');
      setProgress({ done: 0, total: list.length });
      worker.postMessage({ type: 'search', query: trimmed, books: list, requestId: requestRef.current, limit: LIMIT });
    },
    [searchable]
  );

  // run whatever the URL asks for once the book list is known
  useEffect(() => {
    const q = params.get('q') ?? '';
    if (q.trim().length >= 2 && searchable.length) run(q, params.get('in') ?? 'all');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchable.length]);

  const submit = (e) => {
    e.preventDefault();
    const next = new URLSearchParams();
    if (query.trim()) next.set('q', query.trim());
    if (scope !== 'all') next.set('in', scope);
    setParams(next, { replace: true });
    run(query, scope);
  };

  const terms = useMemo(
    () => query.trim().split(/\s+/).filter((s) => s.length > 1),
    [query]
  );
  const bookName = (slug) => books.find((b) => b.slug === slug)?.name ?? slug;
  const isArabicQuery = ARABIC.test(query);

  return (
    <div className="wrap page">
      <PageTitle title={t('search.title')} sub={t('search.subtitle')} />
      <div className="sept" />

      <form className="search-form" onSubmit={submit} role="search">
        <input
          className="search-input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('search.placeholder')}
          aria-label={t('search.title')}
          dir={isArabicQuery ? 'rtl' : undefined}
          autoFocus
        />
        <select
          className="search-select"
          value={scope}
          onChange={(e) => setScope(e.target.value)}
          aria-label={t('search.scope')}
        >
          <option value="all">{t('search.allBooks')}</option>
          {searchable.map((b) => (
            <option key={b.slug} value={b.slug}>{b.name}</option>
          ))}
        </select>
        <button type="submit" className="btn">{t('search.button')}</button>
      </form>

      <p className="muted" style={{ fontSize: '0.83rem', marginTop: 10 }}>{t('search.tip')}</p>

      {status === 'running' && (
        <div aria-live="polite">
          <div className="progress">
            <span style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
          </div>
          <p className="muted center" style={{ fontSize: '0.85rem', marginTop: 8 }}>
            {t('search.loading', { done: progress.done, total: progress.total })}
          </p>
        </div>
      )}

      {status !== 'idle' && (
        <>
          <div className="section-head" style={{ marginTop: 30 }}>
            <h2>
              {status === 'done'
                ? t('search.resultsFor', { count: results.length, query: query.trim() })
                : t('search.searching')}
            </h2>
          </div>

          {status === 'done' && results.length === 0 && (
            <div className="empty-state">
              <h2>{t('search.noResults')}</h2>
              <p className="muted">{t('search.noResultsHint')}</p>
            </div>
          )}

          {results.length >= LIMIT && (
            <p className="muted" style={{ fontSize: '0.85rem' }}>
              {t('search.showingTop', { count: LIMIT })}
            </p>
          )}

          <div className="result-list">
            {results.map((r) => (
              <Link
                key={`${r.book}-${r.chapter}-${r.n}`}
                to={`/${r.book}/chapters/${r.chapter}#h${r.n}`}
                className="result-card"
              >
                <div className="rc-head">
                  <span className="rc-book">{bookName(r.book)}</span>
                  <span className="muted" style={{ fontSize: '0.8rem' }}>#{r.n}</span>
                  {r.ref && <span className="rc-ref">{r.ref}</span>}
                </div>
                <div
                  className={`rc-text${r.script === 'ar' ? ' ar' : ''}`}
                  lang={r.script}
                  dir={r.script === 'ar' ? 'rtl' : 'ltr'}
                >
                  <Highlight text={r.snippet} terms={terms} />
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
