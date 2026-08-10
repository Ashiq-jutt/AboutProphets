import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { LANGUAGES, useI18n } from '../i18n/index.jsx';
import { useDismissable } from '../lib/hooks.js';

function LanguageSwitcher({ compact = false }) {
  const { lang, setLang, t } = useI18n();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useDismissable(close);
  const current = LANGUAGES.find((l) => l.code === lang);

  return (
    <div className="lang-menu" ref={ref}>
      <button
        type="button"
        className="icon-btn"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((o) => !o)}
        title={t('common.language')}
      >
        <span aria-hidden="true">🌐</span>
        {!compact && <span>{current?.native}</span>}
        <span className="sr-only">{t('common.language')}</span>
      </button>

      {open && (
        <ul className="lang-panel" role="listbox" aria-label={t('common.language')}>
          {LANGUAGES.map((l) => (
            <li key={l.code} role="none">
              <button
                type="button"
                role="option"
                aria-current={l.code === lang}
                aria-selected={l.code === lang}
                lang={l.code}
                dir={l.dir}
                onClick={() => {
                  setLang(l.code);
                  close();
                }}
              >
                <span>{l.native}</span>
                <span className="lang-en" dir="ltr">{l.name}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Drawer({ onClose }) {
  const { t } = useI18n();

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
          <button type="button" className="icon-btn" onClick={onClose}>{t('common.close')}</button>
        </div>
        <nav onClick={onClose}>
          <NavLink to="/" end>{t('nav.home')}</NavLink>
          <NavLink to="/search">{t('nav.search')}</NavLink>
          <NavLink to="/bookmarks">{t('nav.bookmarks')}</NavLink>
        </nav>
      </div>
    </>
  );
}

export default function Layout({ children }) {
  const { t } = useI18n();
  const [drawer, setDrawer] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => setDrawer(false), [pathname]);

  return (
    <>
      <a className="skip-link" href="#main">{t('common.skipToContent')}</a>

      <header className="site-header">
        <div className="wrap header-inner">
          <Link to="/" className="brand">
            <span className="mark" aria-hidden="true">ﷺ</span>
            <span>{t('siteName')}</span>
          </Link>

          <nav className="nav" aria-label={t('nav.menu')}>
            <NavLink to="/" end>{t('nav.home')}</NavLink>
            <NavLink to="/search">{t('nav.search')}</NavLink>
            <NavLink to="/bookmarks">{t('nav.bookmarks')}</NavLink>
            <LanguageSwitcher />
          </nav>

          <div className="header-right nav-toggle">
            <LanguageSwitcher compact />
            <button type="button" className="icon-btn" aria-expanded={drawer} onClick={() => setDrawer(true)}>
              <span aria-hidden="true">☰</span>
              <span className="sr-only">{t('nav.menu')}</span>
            </button>
          </div>
        </div>
        {drawer && <Drawer onClose={() => setDrawer(false)} />}
      </header>

      <main id="main">{children}</main>

      <footer className="site-footer">
        <div className="wrap footer-inner">
          <span>© {new Date().getFullYear()} {t('siteName')}</span>
          <nav>
            <Link to="/">{t('nav.home')}</Link>
            <Link to="/search">{t('nav.search')}</Link>
            <Link to="/bookmarks">{t('nav.bookmarks')}</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
