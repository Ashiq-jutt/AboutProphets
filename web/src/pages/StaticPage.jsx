import { useI18n } from '../i18n/index.jsx';
import { getPage } from '../lib/data.js';
import { useAsync, useTitle } from '../lib/hooks.js';
import { ErrorState, Loader, PageTitle } from '../components/common.jsx';

const HEADING_KEY = {
  sadaqah: 'nav.sadaqah',
  volunteer: 'footer.volunteer',
  site_privacy: 'footer.privacy',
  site_terms: 'footer.terms',
};

export default function StaticPage({ name }) {
  const { t } = useI18n();
  const { data, loading, error } = useAsync(() => getPage(name), [name]);
  const heading = t(HEADING_KEY[name] ?? 'siteName');
  useTitle(`${heading} — ${t('siteName')}`);

  if (loading) return <div className="wrap page"><Loader /></div>;
  if (error) return <div className="wrap page"><ErrorState error={error} /></div>;

  return (
    <div className="wrap page">
      <PageTitle title={heading} />
      <div className="sept" />
      <article className="article">
        {data.paragraphs.length ? (
          data.paragraphs.map((p, i) => <p key={i}>{p}</p>)
        ) : (
          <p className="muted">{data.title}</p>
        )}
      </article>
    </div>
  );
}
