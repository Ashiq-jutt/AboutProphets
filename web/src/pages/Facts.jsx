import { useI18n } from '../i18n/index.jsx';
import { getFacts } from '../lib/data.js';
import { useAsync, useTitle } from '../lib/hooks.js';
import { ErrorState, Loader, PageTitle } from '../components/common.jsx';

export default function Facts() {
  const { t } = useI18n();
  const { data, loading, error } = useAsync(getFacts, []);
  useTitle(`${t('facts.title')} — ${t('siteName')}`);

  if (loading) return <div className="wrap page"><Loader /></div>;
  if (error) return <div className="wrap page"><ErrorState error={error} /></div>;

  return (
    <div className="wrap page">
      <PageTitle title={t('facts.title')} sub={t('facts.subtitle')} />
      <div className="sept" />

      <div className="fact-list">
        {data.facts.map((f, i) => (
          <div key={i} className="fact-item">
            <p>{f.fact}</p>
            {f.reference && <span className="ref">{f.reference}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}
