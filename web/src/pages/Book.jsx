import { Link, useParams } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';
import { useSite } from '../lib/site.jsx';
import { bookIcon, getBook } from '../lib/data.js';
import { useAsync, useTitle } from '../lib/hooks.js';
import { Blocks, ErrorState, Loader, PageTitle } from '../components/common.jsx';
import NotFound from './NotFound.jsx';

export default function Book() {
  const { book: slug } = useParams();
  const { t } = useI18n();
  const { books, loading: siteLoading } = useSite();
  const known = books.some((b) => b.slug === slug);

  const { data, loading, error } = useAsync(() => getBook(slug), [slug]);
  useTitle(data ? `${data.name} — ${t('siteName')}` : t('common.loading'));

  // wait for site.json before deciding a slug is bogus
  if (siteLoading || loading) return <div className="wrap page"><Loader /></div>;
  if (!known && error) return <NotFound />;
  if (error) return <div className="wrap page"><ErrorState error={error} /></div>;

  const withHadith = data.topics.filter((c) => c.count > 0);
  const total = data.scraped;

  return (
    <div className="wrap page">
      <PageTitle title={data.name} arabic={data.nameAr} />

      <p className="center muted" style={{ marginTop: 4 }}>
        <img
          src={bookIcon(data.icon)}
          alt=""
          width="44"
          height="44"
          style={{ display: 'inline-block', verticalAlign: 'middle', marginInlineEnd: 10 }}
        />
        {total > 0
          ? `${total.toLocaleString()} ${t('books.hadith')} · ${withHadith.length} ${t('books.chapters')}`
          : t('books.unavailable')}
      </p>

      <div className="sept" />

      {total === 0 && (
        <div className="notice" style={{ marginBottom: 28 }}>
          <strong>{t('books.unavailable')}</strong>
          <br />
          {t('books.unavailableNote')}
        </div>
      )}

      {data.introBlocks?.length > 0 && (
        <section className="section" style={{ marginTop: 0 }}>
          <div className="section-head">
            <h2>{t('book.intro')}</h2>
          </div>
          <div className="card article">
            <Blocks blocks={data.introBlocks} />
          </div>
        </section>
      )}

      <section className="section">
        <div className="section-head">
          <h2>{data.topicsHeading || t('book.chapterList')}</h2>
        </div>

        {data.topics.length === 0 ? (
          <p className="muted center">{t('book.noChapters')}</p>
        ) : (
          <div className="chapter-list">
            {data.topics.map((c) => {
              const names = (
                <>
                  <span className="no">{c.no}</span>
                  <span className="names">
                    {c.title && <span className="en">{c.title}</span>}
                    {c.titleAr && <span className="ar" dir="rtl">{c.titleAr}</span>}
                    {!c.title && !c.titleAr && (
                      <span className="en">
                        {t('books.chapters')} {c.chapterNum}
                      </span>
                    )}
                  </span>
                  <span className="range">
                    {c.hasFile ? c.range || `${c.count} ${t('book.ahadith')}` : t('books.unavailable')}
                  </span>
                </>
              );

              // chapters the source never served have no payload to open
              return c.hasFile ? (
                <Link key={c.chapterNum} to={`/${slug}/chapters/${c.chapterNum}`} className="chapter-row">
                  {names}
                </Link>
              ) : (
                <div key={c.chapterNum} className="chapter-row is-unavailable" aria-disabled="true">
                  {names}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
