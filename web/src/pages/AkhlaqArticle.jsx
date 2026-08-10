import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';
import { getAkhlaqArticle, getAkhlaqIndex } from '../lib/data.js';
import { useAsync, useTitle } from '../lib/hooks.js';
import { Blocks, Loader } from '../components/common.jsx';
import NotFound from './NotFound.jsx';

export default function AkhlaqArticle() {
  const { slug } = useParams();
  const { t } = useI18n();
  const { data, loading, error } = useAsync(() => getAkhlaqArticle(slug), [slug]);
  const index = useAsync(getAkhlaqIndex, []);

  useTitle(data ? `${data.title} — ${t('siteName')}` : t('common.loading'));

  // a few neighbouring topics to keep reading
  const more = useMemo(() => {
    const all = index.data?.articles ?? [];
    if (!all.length) return [];
    const at = all.findIndex((a) => a.slug === slug);
    if (at === -1) return all.slice(0, 3);
    return [...all.slice(at + 1, at + 4), ...all.slice(0, Math.max(0, 3 - (all.length - at - 1)))].slice(0, 3);
  }, [index.data, slug]);

  if (loading) return <div className="wrap page"><Loader /></div>;
  if (error) return <NotFound />;

  const minutes = Math.max(1, Math.round((data.wordCount || 0) / 200));

  return (
    <div className="wrap page">
      <p style={{ marginBottom: 20 }}>
        <Link to="/prophet-muhammad-akhlaq">← {t('akhlaq.backToAll')}</Link>
      </p>

      <article className="article">
        <h1>{data.title}</h1>
        <p className="byline">
          {data.author && <>{data.author} · </>}
          {t('akhlaq.minRead', { count: minutes })}
        </p>

        {data.blocks?.length ? (
          <Blocks blocks={data.blocks} />
        ) : (
          <p className="muted">{t('akhlaq.noArticles')}</p>
        )}
      </article>

      {more.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2>{t('akhlaq.more')}</h2>
            <Link className="more link-more" to="/prophet-muhammad-akhlaq">{t('akhlaq.backToAll')}</Link>
          </div>
          <div className="article-grid">
            {more.map((a) => (
              <article key={a.slug} className="card article-card">
                <h3>
                  <Link to={`/prophet-muhammad-akhlaq/${a.slug}`}>{a.title}</Link>
                </h3>
                {a.excerpt && <p>{a.excerpt}…</p>}
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
