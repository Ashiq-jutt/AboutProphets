import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';
import { getAkhlaqIndex } from '../lib/data.js';
import { useAsync, useDebounced, useTitle } from '../lib/hooks.js';
import { ErrorState, Loader, PageTitle } from '../components/common.jsx';

export default function AkhlaqIndex() {
  const { t } = useI18n();
  const { data, loading, error } = useAsync(getAkhlaqIndex, []);
  const [filter, setFilter] = useState('');
  const debounced = useDebounced(filter, 200);
  useTitle(`${t('akhlaq.title')} — ${t('siteName')}`);

  const articles = useMemo(() => {
    if (!data) return [];
    const q = debounced.trim().toLowerCase();
    if (!q) return data.articles;
    return data.articles.filter(
      (a) => a.title.toLowerCase().includes(q) || a.excerpt.toLowerCase().includes(q)
    );
  }, [data, debounced]);

  if (loading) return <div className="wrap page"><Loader /></div>;
  if (error) return <div className="wrap page"><ErrorState error={error} /></div>;

  return (
    <div className="wrap page">
      <PageTitle title={t('akhlaq.title')} sub={t('akhlaq.subtitle')} />
      <div className="sept" />

      <form className="search-form" onSubmit={(e) => e.preventDefault()} role="search">
        <input
          className="search-input"
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder={`${t('search.button')}… (${data.count})`}
          aria-label={t('akhlaq.title')}
        />
      </form>

      {articles.length === 0 ? (
        <p className="muted center" style={{ marginTop: 40 }}>{t('akhlaq.noArticles')}</p>
      ) : (
        <div className="article-grid" style={{ marginTop: 28 }}>
          {articles.map((a) => (
            <article key={a.slug} className="card article-card">
              <h3>
                <Link to={`/prophet-muhammad-akhlaq/${a.slug}`}>{a.title}</Link>
              </h3>
              {a.excerpt && <p>{a.excerpt}…</p>}
              <Link className="link-more" to={`/prophet-muhammad-akhlaq/${a.slug}`}>
                {t('akhlaq.readMore')}
                {a.wordCount > 0 && (
                  <span className="muted" style={{ fontWeight: 400 }}>
                    {' '}· {t('akhlaq.minRead', { count: Math.max(1, Math.round(a.wordCount / 200)) })}
                  </span>
                )}
              </Link>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
