import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';
import { getIndex, getStory } from '../lib/data.js';
import { useAsync, useTitle } from '../lib/hooks.js';
import { useBookmarks } from '../lib/bookmarks.js';
import { ErrorState, Loader, StoryBlocks } from '../components/common.jsx';
import AyahList from '../components/Ayah.jsx';
import NotFound from './NotFound.jsx';

export default function Story() {
  const { slug } = useParams();
  const { t, lang } = useI18n();
  const { has, toggle } = useBookmarks();

  const index = useAsync(getIndex, []);
  const prophet = index.data?.prophets.find((p) => p.slug === slug) ?? null;

  // only fetch the story when the index says there is one
  const story = useAsync(
    () => (prophet?.hasStory ? getStory(slug, lang, prophet.languages) : Promise.resolve(null)),
    [slug, lang, prophet?.hasStory, prophet?.languages?.join(',')]
  );

  useTitle(prophet ? `${prophet.en} — ${t('siteName')}` : t('common.loading'));

  const neighbours = useMemo(() => {
    const all = index.data?.prophets ?? [];
    const at = all.findIndex((p) => p.slug === slug);
    return {
      prev: at > 0 ? all[at - 1] : null,
      next: at >= 0 && at < all.length - 1 ? all[at + 1] : null,
    };
  }, [index.data, slug]);

  if (index.loading) return <div className="wrap page"><Loader /></div>;
  if (index.error) return <div className="wrap page"><ErrorState error={index.error} /></div>;
  if (!prophet) return <NotFound />;
  if (story.loading) return <div className="wrap page"><Loader /></div>;

  const data = story.data?.story ?? null;
  const fellBack = story.data?.fellBack ?? false;
  const minutes = Math.max(1, Math.round((data?.wordCount || 0) / 200));

  return (
    <div className="wrap page">
      <p style={{ marginBottom: 18 }}>
        <Link to="/">← {t('story.backToAll')}</Link>
      </p>

      <article className="story">
        <h1>{data?.title || prophet.en}</h1>
        <div className="story-ar" dir="rtl">{prophet.ar}</div>
        <p className="byline">
          {prophet.translit}
          {prophet.alsoKnownAs && <> · {prophet.alsoKnownAs}</>}
          {data && <> · {t('story.minRead', { count: minutes })}</>}
        </p>

        {fellBack && (
          <div className="notice" style={{ marginBottom: 26 }}>
            <p style={{ margin: 0 }}>{t('story.notTranslated')}</p>
          </div>
        )}

        {data ? (
          <>
            <StoryBlocks
              blocks={data.blocks}
              slug={slug}
              isSaved={has}
              onToggleSave={(entry) => toggle({ ...entry, prophet: prophet.en })}
              saveLabel={t('story.save')}
              savedLabel={t('story.saved')}
            />

            {data.references?.length > 0 && (
              <section className="section">
                <div className="section-head">
                  <h2>{t('story.references')}</h2>
                </div>
                <p className="muted" style={{ fontSize: '0.85rem', marginTop: -12 }}>
                  {t('story.referencesHint')}
                </p>
                <AyahList references={data.references} />
              </section>
            )}
          </>
        ) : (
          <div className="notice">
            <h2>{t('story.awaitingTitle')}</h2>
            <p>{t('story.awaitingBody')}</p>
            <p style={{ marginBottom: 0 }}>
              <code>node scripts/ingest.mjs --from-html ./raw</code>
            </p>
          </div>
        )}
      </article>

      <nav className="pager" aria-label={t('home.allProphets')}>
        {neighbours.prev ? (
          <Link className="btn ghost" to={`/prophets/${neighbours.prev.slug}`}>
            ← {neighbours.prev.en}
          </Link>
        ) : (
          <span />
        )}
        {neighbours.next && (
          <Link className="btn ghost" to={`/prophets/${neighbours.next.slug}`}>
            {neighbours.next.en} →
          </Link>
        )}
      </nav>
    </div>
  );
}
