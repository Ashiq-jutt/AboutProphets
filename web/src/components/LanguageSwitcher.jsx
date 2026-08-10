import { useCallback, useState } from 'react';
import { LANGUAGES, useI18n } from '../i18n/index.jsx';
import { useDismissable } from '../lib/hooks.js';

export default function LanguageSwitcher({ compact = false }) {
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
        <ul className="lang-panel" role="listbox" aria-label={t('common.language')} style={{ listStyle: 'none', margin: 0 }}>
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
