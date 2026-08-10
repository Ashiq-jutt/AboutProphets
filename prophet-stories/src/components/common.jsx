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
      {onRetry && <button type="button" className="btn" onClick={onRetry}>{t('common.retry')}</button>}
      <p style={{ marginTop: 18 }}><Link to="/">{t('common.backHome')}</Link></p>
    </div>
  );
}

/**
 * Renders the typed blocks the ingest script produces. Paragraphs are wrapped
 * so each one can be saved individually; nothing is injected as raw markup.
 */
export function StoryBlocks({ blocks, slug, onToggleSave, isSaved, saveLabel, savedLabel }) {
  if (!blocks?.length) return null;

  return (
    <>
      {blocks.map((b, i) => {
        if (b.type === 'heading') {
          const Tag = `h${Math.min(Math.max(b.level || 3, 2), 4)}`;
          return <Tag key={i} id={`b${i}`}>{b.text}</Tag>;
        }

        if (b.type === 'quote') {
          return (
            <blockquote key={i} id={`b${i}`}>
              {b.text}
              {b.cite && <cite>{b.cite}</cite>}
            </blockquote>
          );
        }

        if (b.type === 'list') {
          const Tag = b.ordered ? 'ol' : 'ul';
          return (
            <Tag key={i} id={`b${i}`}>
              {b.items.map((item, j) => <li key={j}>{item}</li>)}
            </Tag>
          );
        }

        const saved = isSaved(slug, i);
        return (
          <div className="passage" key={i} id={`b${i}`}>
            <button
              type="button"
              className="passage-save"
              aria-pressed={saved}
              onClick={() => onToggleSave({ slug, index: i, text: b.text })}
            >
              {saved ? savedLabel : saveLabel}
            </button>
            <p>{b.text}</p>
          </div>
        );
      })}
    </>
  );
}
