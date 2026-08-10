import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';
import { useTitle } from '../lib/hooks.js';

export default function NotFound() {
  const { t } = useI18n();
  useTitle(`${t('common.notFound')} — ${t('siteName')}`);

  return (
    <div className="wrap page">
      <div className="empty-state">
        <h2>{t('common.notFound')}</h2>
        <p className="muted">{t('common.notFoundHint')}</p>
        <Link className="btn" to="/">{t('common.backHome')}</Link>
      </div>
    </div>
  );
}
