import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';
import { getBook, getChapter } from '../lib/data.js';
import { useAsync, useTitle } from '../lib/hooks.js';
import { useBookmarks } from '../lib/bookmarks.js';
import { ErrorState, Loader, PageTitle } from '../components/common.jsx';

const DISPLAY_KEY = 'pm.reader.display';
const SCALE_KEY = 'pm.reader.scale';

function useReaderPrefs() {
  const [display, setDisplay] = useState(() => localStorage.getItem(DISPLAY_KEY) || 'both');
  const [scale, setScale] = useState(() => Number(localStorage.getItem(SCALE_KEY)) || 1);

  useEffect(() => {
    localStorage.setItem(DISPLAY_KEY, display);
  }, [display]);

  useEffect(() => {
    localStorage.setItem(SCALE_KEY, String(scale));
    document.documentElement.style.setProperty('--reader-scale', String(scale));
    return () => document.documentElement.style.removeProperty('--reader-scale');
  }, [scale]);

  return { display, setDisplay, scale, setScale };
}

function HadithCard({ h, book, bookName, chapter, display }) {
  const { t } = useI18n();
  const { has, toggle } = useBookmarks();
  const [copied, setCopied] = useState(false);
  const saved = has(book, chapter, h.n);
  const anchor = `h${h.n}`;

  const copy = useCallback(async () => {
    const parts = [h.ar, h.en, h.ref].filter(Boolean);
    try {
      await navigator.clipboard.writeText(parts.join('\n\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked — nothing useful to do */
    }
  }, [h]);

  const showAr = display !== 'en' && h.ar;
  const showEn = display !== 'ar' && (h.en || h.segments);

  return (
    <article className="hadith-card" id={anchor}>
      <div className="hadith-head">
        <span className="h-name">{h.title || `${bookName} ${h.n}`}</span>
        <div className="hadith-actions">
          <button type="button" onClick={copy}>
            {copied ? t('chapter.copied') : t('chapter.copy')}
          </button>
          <button
            type="button"
            aria-pressed={saved}
            onClick={() =>
              toggle({
                book,
                bookName,
                chapter,
                n: h.n,
                title: h.title,
                ref: h.ref,
                preview: (h.en || h.ar || '').slice(0, 180),
              })
            }
          >
            {saved ? t('chapter.bookmarkRemove') : t('chapter.bookmarkAdd')}
          </button>
        </div>
      </div>

      {h.narration && <p className="hadith-narration">{h.narration}</p>}

      {/* Books like at-Targhib interleave arabic and english line by line —
          render the original sequence when the scrape preserved it. */}
      {h.segments?.length ? (
        h.segments
          .filter((s) => (s.lang === 'ar' ? showAr : showEn))
          .map((s, i) => (
            <div key={i} className="hadith-seg">
              {s.lang === 'ar' ? (
                <p className="hadith-ar" lang="ar" dir="rtl">{s.text}</p>
              ) : (
                <p className="hadith-en" lang="en" dir="ltr">{s.text}</p>
              )}
            </div>
          ))
      ) : (
        <>
          {showAr && <p className="hadith-ar" lang="ar" dir="rtl">{h.ar}</p>}
          {showEn && h.en && <p className="hadith-en" lang="en" dir="ltr">{h.en}</p>}
        </>
      )}

      {(h.grade || h.ref) && (
        <>
          <div className="grade-sept" />
          <div className="hadith-meta">
            {h.ref && <span><b>{t('chapter.reference')}:</b> {h.ref}</span>}
            {h.grade && <span><b>{t('chapter.grade')}:</b> {h.grade}</span>}
          </div>
        </>
      )}
    </article>
  );
}

export default function Chapter() {
  const { book: slug, num } = useParams();
  const chapterNum = Number(num);
  const { t } = useI18n();
  const { display, setDisplay, scale, setScale } = useReaderPrefs();

  const bookState = useAsync(() => getBook(slug), [slug]);
  const { data, loading, error } = useAsync(() => getChapter(slug, chapterNum), [slug, chapterNum]);

  const bookName = bookState.data?.name ?? slug;
  useTitle(data ? `${bookName} — ${data.topic || `${t('books.chapters')} ${chapterNum}`}` : t('common.loading'));

  if (loading) return <div className="wrap page"><Loader /></div>;
  if (error) return <div className="wrap page"><ErrorState error={error} /></div>;

  const topics = bookState.data?.topics ?? [];
  const idx = topics.findIndex((c) => c.chapterNum === chapterNum);
  const prev = idx > 0 ? topics[idx - 1] : null;
  const next = idx >= 0 && idx < topics.length - 1 ? topics[idx + 1] : null;
  const meta = idx >= 0 ? topics[idx] : null;

  return (
    <div className="wrap page">
      <p className="center" style={{ marginBottom: 12 }}>
        <Link to={`/${slug}`}>← {bookName}</Link>
      </p>

      <PageTitle
        title={meta?.title || data.topic || `${t('books.chapters')} ${chapterNum}`}
        arabic={meta?.titleAr || data.topicAr}
        sub={
          data.hadithCount > 0
            ? `${t('chapter.hadithCount', { count: data.hadithCount })}${meta?.range ? ` · ${meta.range}` : ''}`
            : undefined
        }
      />

      <div className="sept" />

      {data.hadithCount > 0 && (
        <div className="reader-bar">
          <span className="muted" style={{ fontSize: '0.82rem' }}>{t('reader.display')}</span>
          <div className="seg" role="group" aria-label={t('reader.display')}>
            {['ar', 'en', 'both'].map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={display === mode}
                onClick={() => setDisplay(mode)}
              >
                {t(`reader.${mode === 'ar' ? 'arabic' : mode === 'en' ? 'english' : 'both'}`)}
              </button>
            ))}
          </div>

          <div className="spacer" />
          <span className="muted" style={{ fontSize: '0.82rem' }}>{t('reader.fontSize')}</span>
          <div className="seg" role="group" aria-label={t('reader.fontSize')}>
            <button
              type="button"
              onClick={() => setScale((s) => Math.max(0.85, Math.round((s - 0.1) * 100) / 100))}
              aria-label={t('reader.decrease')}
            >
              A−
            </button>
            <button
              type="button"
              onClick={() => setScale((s) => Math.min(1.6, Math.round((s + 0.1) * 100) / 100))}
              aria-label={t('reader.increase')}
            >
              A+
            </button>
          </div>
        </div>
      )}

      {data.chapterTitles?.length > 1 && (
        <div className="card" style={{ marginBottom: 24 }}>
          <ul style={{ margin: 0, paddingInlineStart: 20 }}>
            {data.chapterTitles.slice(1).map((title, i) => (
              <li key={i} style={{ marginBottom: 4 }}>{title}</li>
            ))}
          </ul>
        </div>
      )}

      {data.hadithCount === 0 ? (
        <div className="notice">
          <strong>{t('chapter.noHadith')}</strong>
          <br />
          {t('chapter.noHadithNote')}
        </div>
      ) : (
        <div className="hadith-list">
          {data.hadiths.map((h) => (
            <HadithCard
              key={h.n}
              h={h}
              book={slug}
              bookName={bookName}
              chapter={chapterNum}
              display={display}
            />
          ))}
        </div>
      )}

      <nav className="pager" aria-label={t('books.chapters')}>
        {prev ? (
          <Link className="btn ghost" to={`/${slug}/chapters/${prev.chapterNum}`}>
            ← {prev.title || `${t('books.chapters')} ${prev.chapterNum}`}
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link className="btn ghost" to={`/${slug}/chapters/${next.chapterNum}`}>
            {next.title || `${t('books.chapters')} ${next.chapterNum}`} →
          </Link>
        )}
      </nav>
    </div>
  );
}
