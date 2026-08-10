import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import en from './locales/en.js';
import ar from './locales/ar.js';
import ur from './locales/ur.js';
import hi from './locales/hi.js';
import fa from './locales/fa.js';

const RESOURCES = { en, ar, ur, hi, fa };

export const LANGUAGES = [
  { code: 'en', name: 'English', native: 'English', dir: 'ltr' },
  { code: 'ar', name: 'Arabic', native: 'العربية', dir: 'rtl' },
  { code: 'ur', name: 'Urdu', native: 'اردو', dir: 'rtl' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी', dir: 'ltr' },
  { code: 'fa', name: 'Persian', native: 'فارسی', dir: 'rtl' },
];

const CODES = LANGUAGES.map((l) => l.code);
const STORAGE_KEY = 'pm.lang';

export const dirOf = (code) => LANGUAGES.find((l) => l.code === code)?.dir ?? 'ltr';
export const isRtl = (code) => dirOf(code) === 'rtl';

function detectLanguage() {
  const fromQuery = new URLSearchParams(window.location.search).get('lang');
  if (fromQuery && CODES.includes(fromQuery)) return fromQuery;

  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (stored && CODES.includes(stored)) return stored;

  for (const tag of navigator.languages || [navigator.language || 'en']) {
    const base = String(tag).toLowerCase().split('-')[0];
    if (CODES.includes(base)) return base;
    if (base === 'fas' || base === 'per') return 'fa';
  }
  return 'en';
}

/** Walk a dotted key path, falling back to English then to the key itself. */
function resolve(lang, key) {
  const walk = (obj) => key.split('.').reduce((acc, part) => (acc == null ? acc : acc[part]), obj);
  const hit = walk(RESOURCES[lang]);
  if (typeof hit === 'string') return hit;
  const fallback = walk(RESOURCES.en);
  return typeof fallback === 'string' ? fallback : key;
}

function interpolate(template, vars) {
  if (!vars) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (m, name) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : m
  );
}

const I18nContext = createContext(null);

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    if (typeof window === 'undefined') return 'en';
    return detectLanguage();
  });

  const dir = dirOf(lang);

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('lang', lang);
    root.setAttribute('dir', dir);
    root.setAttribute('data-lang', lang);
    window.localStorage.setItem(STORAGE_KEY, lang);
  }, [lang, dir]);

  const setLang = useCallback((next) => {
    if (!CODES.includes(next)) return;
    setLangState(next);
    // keep a shareable ?lang= in the URL without adding a history entry
    const url = new URL(window.location.href);
    if (next === 'en') url.searchParams.delete('lang');
    else url.searchParams.set('lang', next);
    window.history.replaceState({}, '', url);
  }, []);

  const t = useCallback(
    (key, vars) => {
      // pluralisation: `foo.count` picks foo.count_one / foo.count_other
      if (vars && typeof vars.count === 'number') {
        const suffix = vars.count === 1 ? '_one' : '_other';
        const plural = resolve(lang, key + suffix);
        if (plural !== key + suffix) return interpolate(plural, vars);
      }
      return interpolate(resolve(lang, key), vars);
    },
    [lang]
  );

  const value = useMemo(() => ({ lang, dir, rtl: dir === 'rtl', setLang, t }), [lang, dir, setLang, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
