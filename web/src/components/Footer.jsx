import { Link } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';
import { useSite } from '../lib/site.jsx';

export default function Footer() {
  const { t } = useI18n();
  const { totals } = useSite();
  const year = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="footer-grid">
          <div className="footer-col">
            <h3>{t('nav.books')}</h3>
            <ul>
              <li><Link to="/#books">{t('footer.hadithCollection')}</Link></li>
              <li><Link to="/hadith-search">{t('nav.search')}</Link></li>
              <li><Link to="/bookmarks">{t('nav.bookmarks')}</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h3>{t('nav.akhlaq')}</h3>
            <ul>
              <li><Link to="/prophet-muhammad-akhlaq">{t('footer.akhlaqAnecdote')}</Link></li>
              <li><Link to="/reminders">{t('footer.hadithReminders')}</Link></li>
              <li><Link to="/facts">{t('nav.facts')}</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h3>{t('nav.sadaqah')}</h3>
            <ul>
              <li><Link to="/sadaqah">{t('footer.contribute')}</Link></li>
              <li><Link to="/volunteer">{t('footer.volunteer')}</Link></li>
              <li><Link to="/site/privacy">{t('footer.privacy')}</Link></li>
              <li><Link to="/site/terms">{t('footer.terms')}</Link></li>
            </ul>
          </div>

          <div className="footer-col">
            <h3>WordofAllah.com</h3>
            <a
              className="footer-app"
              href="https://www.wordofallah.com"
              target="_blank"
              rel="noopener noreferrer"
            >
              <img src="/assets/images/woa-app.svg" alt="" width="34" height="34" />
              <span>{t('footer.quranApp')}</span>
            </a>
          </div>
        </div>

        <div className="footer-bottom">
          <span>{t('footer.copyright', { year })}</span>
          {typeof totals.hadith === 'number' && (
            <span className="muted">
              {totals.hadith.toLocaleString()} {t('books.hadith')} · {totals.akhlaq} {t('nav.akhlaq')}
            </span>
          )}
          <span className="social">
            <a href="https://www.facebook.com/ProphetMuhammadcom/" target="_blank" rel="noopener noreferrer">
              Facebook
            </a>
            <a href="https://www.instagram.com/prophetmuhammad.co/" target="_blank" rel="noopener noreferrer">
              Instagram
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
