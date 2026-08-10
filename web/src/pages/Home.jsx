import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';
import { useSite } from '../lib/site.jsx';
import { bookIcon, getHome } from '../lib/data.js';
import { useAsync, useTitle } from '../lib/hooks.js';
import { ErrorState, Loader } from '../components/common.jsx';

function BookGrid({ books }) {
  const { t } = useI18n();
  return (
    <div className="book-grid">
      {books.map((b) => (
        <Link
          key={b.slug}
          to={`/${b.slug}`}
          className={`book-card${b.available ? '' : ' is-unavailable'}`}
        >
          <img src={bookIcon(b.icon)} alt="" width="54" height="54" loading="lazy" />
          <span className="ar">{b.nameAr}</span>
          <span className="en">{b.name}</span>
          <span className="count">
            {b.available
              ? `${b.count.toLocaleString()} ${t('books.hadith')}`
              : t('books.unavailable')}
          </span>
        </Link>
      ))}
    </div>
  );
}

function FactCarousel({ facts }) {
  const { t, rtl } = useI18n();
  const [i, setI] = useState(0);
  const total = facts.length;

  useEffect(() => {
    if (total < 2) return undefined;
    const id = setInterval(() => setI((n) => (n + 1) % total), 8000);
    return () => clearInterval(id);
  }, [total]);

  if (!total) return null;
  const fact = facts[i];
  const go = (delta) => setI((n) => (n + delta + total) % total);

  return (
    <div>
      <div className="fact-slider">
        <button type="button" className="fact-nav" onClick={() => go(-1)} aria-label={t('facts.previous')}>
          {rtl ? '›' : '‹'}
        </button>
        <div className="fact-box" aria-live="polite">
          <p>{fact.fact}</p>
          {fact.reference && <span className="ref">{fact.reference}</span>}
        </div>
        <button type="button" className="fact-nav" onClick={() => go(1)} aria-label={t('facts.next')}>
          {rtl ? '‹' : '›'}
        </button>
      </div>
      <div className="fact-dots">
        {facts.slice(0, 12).map((_, n) => (
          <button
            key={n}
            type="button"
            aria-current={n === i % 12}
            aria-label={`${n + 1}`}
            onClick={() => setI(n)}
          />
        ))}
      </div>
    </div>
  );
}

export default function Home() {
  const { t } = useI18n();
  const { books } = useSite();
  const { data, loading, error } = useAsync(getHome, []);
  useTitle(`${t('siteName')} — ${t('nav.home')}`);

  if (loading) return <div className="wrap page"><Loader /></div>;
  if (error) return <div className="wrap page"><ErrorState error={error} /></div>;

  const list = books.length ? books : data.books;

  return (
    <div className="wrap page">
      <section className="hero">
        <img className="logo" src="/assets/images/logo_pc.svg" alt="" width="240" height="96" />
        <h1>{t('siteName')}</h1>
        <p className="tagline">{t('tagline')}</p>
      </section>

      <div className="sept" />

      {/* Akhlaq */}
      <section className="section">
        <div className="section-head">
          <h2>{t('home.akhlaqHeading')}</h2>
          <Link className="more link-more" to="/prophet-muhammad-akhlaq">
            {t('home.viewAllTopics')}
          </Link>
        </div>
        <div className="article-grid">
          {data.featuredAkhlaq.map((a) => (
            <article key={a.slug} className="card article-card">
              <h3>
                <Link to={`/prophet-muhammad-akhlaq/${a.slug}`}>{a.title}</Link>
              </h3>
              <Link className="link-more" to={`/prophet-muhammad-akhlaq/${a.slug}`}>
                {t('home.readMore')}
              </Link>
            </article>
          ))}
        </div>
      </section>

      {/* Reminders */}
      {data.reminderImages?.length > 0 && (
        <section className="section">
          <div className="section-head">
            <h2>{t('home.remindersHeading')}</h2>
            <Link className="more link-more" to="/reminders">{t('home.viewAllReminders')}</Link>
          </div>
          <div className="reminder-grid">
            {data.reminderImages.slice(0, 3).map((src) => (
              <Link key={src} to="/reminders" className="reminder-item">
                <img src={src} alt="" loading="lazy" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Books */}
      <section className="section" id="books">
        <div className="section-head">
          <h2>{t('home.booksHeading')}</h2>
          <Link className="more link-more" to="/hadith-search">{t('nav.search')}</Link>
        </div>
        <BookGrid books={list} />
      </section>

      {/* Quick facts */}
      <section className="section">
        <div className="section-head">
          <h2>{t('home.factsHeading')}</h2>
          <Link className="more link-more" to="/facts">{t('home.viewAllFacts')}</Link>
        </div>
        <FactCarousel facts={data.quickFacts} />
      </section>

      {/* Intro prose */}
      <section className="section">
        <div className="section-head">
          <h2>{t('siteName')}</h2>
        </div>
        <div className="card intro-prose">
          {data.intro.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </section>
    </div>
  );
}
