import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';
import { getIndex, getSearchIndex } from '../lib/data.js';
import { useAsync, useDebounced, useTitle } from '../lib/hooks.js';
import { ErrorState, Loader } from '../components/common.jsx';

const LIMIT = 200;
const ARABIC = /[؀-ۿ]/;

function normalizeArabic(s) {
  return s
    .replace(/[ً-ٰٟۖ-ۭ]/g, '')
    .replace(/ـ/g, '')
    .replace(/[آأإٱ]/g, 'ا')
    .replace(/[ىی]/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ک/g, 'ك')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeLatin(s) {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
}

const normalize = (s) => (ARABIC.test(s) ? normalizeArabic(s) : normalizeLatin(s));

/** Wrap matches without ever injecting markup from the data. */
function Highlight({ text, terms }) {
  if (!terms.length) return text;
  const pattern = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  // split() with a capture group puts matches at the odd indexes — do not call
  // pattern.test() here, a /g regex carries lastIndex between calls.
  return text.split(pattern).map((part, i) =>
    i % 2 === 1 ? <mark key={i}>{part}</mark> : <span key={i}>{part}</span>
  );
}

function snippet(text, at, width = 240) {
  if (at < 0) return text.slice(0, width);
  const start = Math.max(0, at - Math.floor(width / 3));
  const end = Math.min(text.length, start + width);
  return (start > 0 ? '…' : '') + text.slice(start, end).trim() + (end < text.length ? '…' : '');
}

export default function Search() {
  const { t, lang } = useI18n();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get('q') ?? '');
  const debounced = useDebounced(query, 250);

  const index = useAsync(getIndex, []);
  const rows = useAsync(() => getSearchIndex(lang), [lang]);
  useTitle(`${t('search.title')} — ${t('siteName')}`);

  const nameOf = useMemo(() => {
    const map = new Map((index.data?.prophets ?? []).map((p) => [p.slug, p]));
    return (slug) => map.get(slug);
  }, [index.data]);

  const terms = useMemo(
    () => debounced.trim().split(/\s+/).filter((s) => s.length > 1),
    [debounced]
  );

  const results = useMemo(() => {
    const all = rows.data ?? [];
    const q = normalize(debounced);
    if (q.length < 2 || !all.length) return [];

    const parts = q.split(' ').filter(Boolean);
    const hits = [];
    for (const [slug, i, text] of all) {
      const norm = normalize(text);
      if (!parts.every((p) => norm.includes(p))) continue;
      hits.push({ slug, index: i, snippet: snippet(text, norm.indexOf(parts[0])) });
      if (hits.length >= LIMIT) break;
    }
    return hits;
  }, [rows.data, debounced]);

  if (index.loading || rows.loading) return <div className="wrap page"><Loader /></div>;
  if (index.error) return <div className="wrap page"><ErrorState error={index.error} /></div>;

  const nothingIngested = (rows.data ?? []).length === 0;
  const langHasNoStories = nothingIngested && (index.data?.withStory ?? 0) > 0;

  return (
    <div className="wrap page">
      <section className="hero" style={{ paddingBlock: '28px 0' }}>
        <h1>{t('search.title')}</h1>
      </section>
      <div className="rule" />

      <form
        className="search-form"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          const next = new URLSearchParams();
          if (query.trim()) next.set('q', query.trim());
          setParams(next, { replace: true });
        }}
      >
        <input
          className="search-input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('search.placeholder')}
          aria-label={t('search.title')}
          dir={ARABIC.test(query) ? 'rtl' : undefined}
          disabled={nothingIngested}
          autoFocus
        />
        <button type="submit" className="btn" disabled={nothingIngested}>
          {t('search.button')}
        </button>
      </form>

      {nothingIngested ? (
        <div className="notice" style={{ marginTop: 30 }}>
          <p style={{ margin: 0 }}>{t(langHasNoStories ? 'search.notTranslated' : 'search.empty')}</p>
        </div>
      ) : (
        <>
          {debounced.trim().length >= 2 && (
            <div className="section-head" style={{ marginTop: 30 }}>
              <h2>{t('search.resultsFor', { count: results.length, query: debounced.trim() })}</h2>
            </div>
          )}

          {debounced.trim().length >= 2 && results.length === 0 && (
            <div className="empty-state">
              <h2>{t('search.noResults')}</h2>
              <p className="muted">{t('search.noResultsHint')}</p>
            </div>
          )}

          <div className="result-list">
            {results.map((r) => {
              const p = nameOf(r.slug);
              return (
                <Link key={`${r.slug}-${r.index}`} to={`/prophets/${r.slug}#b${r.index}`} className="result-card">
                  <div className="rc-head">
                    <span className="rc-name">{p?.en ?? r.slug}</span>
                    <span className="rc-ar" dir="rtl">{p?.ar}</span>
                  </div>
                  <div>
                    <Highlight text={r.snippet} terms={terms} />
                  </div>
                </Link>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
