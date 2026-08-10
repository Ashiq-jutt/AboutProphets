import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';

export function Loader({ label }) {
  const { t } = useI18n();
  return (
    <div role="status" aria-live="polite">
      <div className="spinner" />
      <p className="center muted">{label ?? t('common.loading')}</p>
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  const { t } = useI18n();
  return (
    <div className="empty-state">
      <h2>{t('common.error')}</h2>
      <p className="muted">{error?.message}</p>
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          {t('common.retry')}
        </button>
      )}
      <p style={{ marginTop: 18 }}>
        <Link to="/">{t('common.backHome')}</Link>
      </p>
    </div>
  );
}

/** The site's title block: big english name, gold accent, arabic subtitle. */
export function PageTitle({ title, accent, arabic, sub }) {
  return (
    <div className="page-title">
      <h1>
        {title}
        {accent && <span className="accent">{accent}</span>}
      </h1>
      {arabic && <div className="ar" dir="rtl">{arabic}</div>}
      {sub && <p className="sub">{sub}</p>}
    </div>
  );
}

/**
 * Renders the typed blocks produced by the scraper (paragraph / heading /
 * quote / list). Using typed blocks rather than raw HTML means nothing from the
 * scrape is ever injected into the DOM as markup.
 */
export function Blocks({ blocks }) {
  if (!blocks?.length) return null;
  return (
    <>
      {blocks.map((b, i) => {
        if (b.type === 'heading') {
          const Tag = `h${Math.min(Math.max(b.level || 3, 2), 5)}`;
          return <Tag key={i}>{b.text}</Tag>;
        }
        if (b.type === 'quote') {
          return (
            <blockquote key={i}>
              {b.text}
              {b.cite && <cite>{b.cite}</cite>}
            </blockquote>
          );
        }
        if (b.type === 'list') {
          const Tag = b.ordered ? 'ol' : 'ul';
          return (
            <Tag key={i}>
              {b.items.map((item, j) => (
                <li key={j}>{item}</li>
              ))}
            </Tag>
          );
        }
        return <p key={i}>{b.text}</p>;
      })}
    </>
  );
}
