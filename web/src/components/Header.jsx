import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useI18n } from '../i18n/index.jsx';
import { useSite } from '../lib/site.jsx';
import { bookIcon } from '../lib/data.js';
import { useDismissable } from '../lib/hooks.js';
import LanguageSwitcher from './LanguageSwitcher.jsx';

function BooksDropdown() {
  const { t } = useI18n();
  const { books } = useSite();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismissable(close);

  return (
    <div className="nav-dropdown" ref={ref}>
      <button
        type="button"
        className="nav-link"
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen((o) => !o)}
      >
        {t('nav.books')}
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="dropdown-panel">
          {books.map((b) => (
            <Link key={b.slug} to={`/${b.slug}`} onClick={close}>
              <img src={bookIcon(b.icon)} alt="" width="22" height="22" />
              <span>{b.name}</span>
              <span className="dd-ar">{b.nameAr}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function Drawer({ onClose }) {
  const { t } = useI18n();
  const { books } = useSite();

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <>
      <button className="drawer-backdrop" aria-label={t('common.close')} onClick={onClose} />
      <div className="drawer" role="dialog" aria-modal="true" aria-label={t('nav.menu')}>
        <div className="drawer-head">
          <strong>{t('nav.menu')}</strong>
          <button type="button" className="icon-btn" onClick={onClose}>
            {t('common.close')}
          </button>
        </div>
        <nav onClick={onClose}>
          <NavLink to="/" end>{t('nav.home')}</NavLink>
          <NavLink to="/hadith-search">{t('nav.search')}</NavLink>
          <NavLink to="/bookmarks">{t('nav.bookmarks')}</NavLink>
          <NavLink to="/prophet-muhammad-akhlaq">{t('nav.akhlaq')}</NavLink>
          <NavLink to="/reminders">{t('nav.reminders')}</NavLink>
          <NavLink to="/facts">{t('nav.facts')}</NavLink>
          <NavLink to="/sadaqah">{t('nav.sadaqah')}</NavLink>
        </nav>
        <div className="drawer-section">{t('nav.books')}</div>
        <div className="drawer-books" onClick={onClose}>
          {books.map((b) => (
            <NavLink key={b.slug} to={`/${b.slug}`}>
              {b.name}
            </NavLink>
          ))}
        </div>
      </div>
    </>
  );
}

export default function Header() {
  const { t } = useI18n();
  const [drawer, setDrawer] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setDrawer(false), [pathname]);

  return (
    <header className="site-header">
      <div className="wrap header-inner">
        <Link to="/" className="brand">
          <img src="/assets/images/logo_sm.svg" alt="" width="42" height="42" />
          <span className="brand-text">{t('siteName')}</span>
        </Link>

        <nav className="nav-desktop" aria-label={t('nav.menu')}>
          <NavLink to="/" end className="nav-link">{t('nav.home')}</NavLink>
          <NavLink to="/hadith-search" className="nav-link">{t('nav.search')}</NavLink>
          <NavLink to="/bookmarks" className="nav-link">{t('nav.bookmarks')}</NavLink>
          <NavLink to="/prophet-muhammad-akhlaq" className="nav-link">{t('nav.akhlaq')}</NavLink>
          <NavLink to="/reminders" className="nav-link">{t('nav.reminders')}</NavLink>
          <NavLink to="/facts" className="nav-link">{t('nav.facts')}</NavLink>
          <BooksDropdown />
          <LanguageSwitcher />
        </nav>

        <div className="nav-toggle" style={{ display: 'flex', gap: 8, marginInlineStart: 'auto' }}>
          <LanguageSwitcher compact />
          <button
            type="button"
            className="icon-btn"
            aria-expanded={drawer}
            onClick={() => setDrawer(true)}
          >
            <span aria-hidden="true">☰</span>
            <span className="sr-only">{t('nav.menu')}</span>
          </button>
        </div>
      </div>

      {drawer && <Drawer onClose={() => setDrawer(false)} />}
    </header>
  );
}
