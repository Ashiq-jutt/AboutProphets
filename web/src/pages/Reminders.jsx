import { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../i18n/index.jsx';
import { getReminders } from '../lib/data.js';
import { useAsync, useTitle } from '../lib/hooks.js';
import { ErrorState, Loader, PageTitle } from '../components/common.jsx';

function Lightbox({ images, index, onClose, onStep }) {
  const { t } = useI18n();
  const img = images[index];

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onStep(1);
      if (e.key === 'ArrowLeft') onStep(-1);
    };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose, onStep]);

  return (
    <div className="lightbox" role="dialog" aria-modal="true" aria-label={t('reminders.title')}>
      <button className="lb-close" onClick={onClose} aria-label={t('common.close')}>✕</button>
      <button className="lb-prev" onClick={() => onStep(-1)} aria-label={t('reminders.previous')}>‹</button>
      <img src={img.src} alt="" />
      <button className="lb-next" onClick={() => onStep(1)} aria-label={t('reminders.next')}>›</button>
      <div className="lb-bar">
        <a className="btn" href={img.src} download={img.filename}>{t('reminders.download')}</a>
      </div>
    </div>
  );
}

export default function Reminders() {
  const { t } = useI18n();
  const { data, loading, error } = useAsync(getReminders, []);
  const [open, setOpen] = useState(-1);
  useTitle(`${t('reminders.title')} — ${t('siteName')}`);

  const step = useCallback(
    (delta) => {
      const total = data?.images.length ?? 0;
      if (!total) return;
      setOpen((i) => (i + delta + total) % total);
    },
    [data]
  );

  if (loading) return <div className="wrap page"><Loader /></div>;
  if (error) return <div className="wrap page"><ErrorState error={error} /></div>;

  return (
    <div className="wrap page">
      <PageTitle title={t('reminders.title')} sub={t('reminders.subtitle')} />
      <div className="sept" />

      <div className="reminder-grid">
        {data.images.map((img, i) => (
          <button
            key={img.filename}
            type="button"
            className="reminder-item"
            onClick={() => setOpen(i)}
            aria-label={t('reminders.open')}
          >
            <img src={img.src} alt="" loading="lazy" />
          </button>
        ))}
      </div>

      {open >= 0 && (
        <Lightbox images={data.images} index={open} onClose={() => setOpen(-1)} onStep={step} />
      )}
    </div>
  );
}
