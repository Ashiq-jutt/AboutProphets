import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';
import { useBookmarks } from '../lib/bookmarks.js';
import { useTitle } from '../lib/hooks.js';

export default function Bookmarks() {
  const { t } = useI18n();
  const { items, remove, clear } = useBookmarks();
  useTitle(`${t('bookmarks.title')} — ${t('siteName')}`);

  return (
    <div className="wrap page">
      <section className="hero" style={{ paddingBlock: '28px 0' }}>
        <h1>{t('bookmarks.title')}</h1>
        <p>{t('bookmarks.subtitle')}</p>
      </section>
      <div className="rule" />

      {items.length === 0 ? (
        <div className="empty-state">
          <h2>{t('bookmarks.empty')}</h2>
          <p className="muted">{t('bookmarks.emptyHint')}</p>
          <Link className="btn" to="/">{t('home.allProphets')}</Link>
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
                  <span className="rc-name">{b.prophet || b.slug}</span>
                </div>
                <p style={{ marginTop: 0 }}>{b.text}</p>
                <div style={{ display: 'flex', gap: 14, marginTop: 12 }}>
                  <Link to={`/prophets/${b.slug}#b${b.index}`}>{t('home.readStory')}</Link>
                  <button
                    type="button"
                    style={{ border: 0, background: 'none', cursor: 'pointer', color: 'var(--teal)', padding: 0 }}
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
