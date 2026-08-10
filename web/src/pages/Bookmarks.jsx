import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';
import { useBookmarks } from '../lib/bookmarks.js';
import { useTitle } from '../lib/hooks.js';
import { PageTitle } from '../components/common.jsx';

export default function Bookmarks() {
  const { t } = useI18n();
  const { items, remove, clear } = useBookmarks();
  useTitle(`${t('bookmarks.title')} — ${t('siteName')}`);

  return (
    <div className="wrap page">
      <PageTitle title={t('bookmarks.title')} sub={t('bookmarks.subtitle')} />
      <div className="sept" />

      {items.length === 0 ? (
        <div className="empty-state">
          <h2>{t('bookmarks.empty')}</h2>
          <p className="muted">{t('bookmarks.emptyHint')}</p>
          <Link className="btn" to="/hadith-search">{t('nav.search')}</Link>
        </div>
      ) : (
        <>
          <div className="section-head">
            <h2>{t('bookmarks.count', { count: items.length })}</h2>
            <button
              type="button"
              className="btn ghost more"
              onClick={() => {
                if (window.confirm(t('bookmarks.confirmClear'))) clear();
              }}
            >
              {t('bookmarks.clearAll')}
            </button>
          </div>

          <div className="result-list">
            {items.map((b) => (
              <div key={b.key} className="result-card">
                <div className="rc-head">
                  <span className="rc-book">{b.bookName || b.book}</span>
                  <span className="muted" style={{ fontSize: '0.8rem' }}>#{b.n}</span>
                  {b.ref && <span className="rc-ref">{b.ref}</span>}
                </div>
                <p className="rc-text" style={{ marginTop: 0 }}>{b.preview}</p>
                <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
                  <Link to={`/${b.book}/chapters/${b.chapter}#h${b.n}`} className="link-more">
                    {t('home.readMore')}
                  </Link>
                  <button
                    type="button"
                    className="link-more"
                    style={{ border: 0, background: 'none', cursor: 'pointer', color: 'var(--gold-dark)', padding: 0 }}
                    onClick={() => remove(b.key)}
                  >
                    {t('bookmarks.remove')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
