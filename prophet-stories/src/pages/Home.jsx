import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';
import { getIndex } from '../lib/data.js';
import { useAsync, useDebounced, useTitle } from '../lib/hooks.js';
import { ErrorState, Loader } from '../components/common.jsx';

export default function Home() {
  const { t } = useI18n();
  const { data, loading, error } = useAsync(getIndex, []);
  const [filter, setFilter] = useState('');
  const debounced = useDebounced(filter);
  useTitle(t('siteName'));

  const prophets = useMemo(() => {
    if (!data) return [];
    const q = debounced.trim().toLowerCase();
    if (!q) return data.prophets;
    return data.prophets.filter(
      (p) =>
        p.en.toLowerCase().includes(q) ||
        p.translit.toLowerCase().includes(q) ||
        (p.alsoKnownAs || '').toLowerCase().includes(q) ||
        p.ar.includes(q)
    );
  }, [data, debounced]);

  if (loading) return <div className="wrap page"><Loader /></div>;
  if (error) return <div className="wrap page"><ErrorState error={error} /></div>;

  const pct = data.count ? Math.round((data.withStory / data.count) * 100) : 0;

  return (
    <div className="wrap page">
      <section className="hero">
        <h1>{t('home.heading')}</h1>
        <div className="ar" dir="rtl">قصص الأنبياء</div>
        <p>{t('home.sub')}</p>
      </section>

      <div className="rule" />

      <div className="section-head">
        <h2>{t('home.allProphets')}</h2>
        <span className="more muted" style={{ fontSize: '0.85rem' }}>
          {t('home.progress', { done: data.withStory, total: data.count })}
        </span>
      </div>

      <div className="progress-line" aria-hidden="true">
        <span style={{ width: `${pct}%` }} />
      </div>

      <form className="search-form" style={{ marginTop: 22 }} onSubmit={(e) => e.preventDefault()} role="search">
        <input
          className="search-input"
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={t('home.filter')}
          aria-label={t('home.filter')}
        />
      </form>

      {prophets.length === 0 ? (
        <p className="center muted" style={{ marginTop: 40 }}>{t('home.noMatches')}</p>
      ) : (
        <div className="prophet-grid" style={{ marginTop: 26 }}>
          {prophets.map((p) => (
            <Link
              key={p.slug}
              to={`/prophets/${p.slug}`}
              className={`prophet-card${p.hasStory ? '' : ' is-awaiting'}`}
            >
              <span className="order">{p.order}</span>
              <span className="ar" dir="rtl">{p.ar}</span>
              <span className="en">{p.en}</span>
              {p.alsoKnownAs && <span className="aka">{p.alsoKnownAs}</span>}
              <span className="status">
                <span className={`pill ${p.hasStory ? 'ready' : 'awaiting'}`}>
                  {p.hasStory ? t('home.ready') : t('home.awaiting')}
                </span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
