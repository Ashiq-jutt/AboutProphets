import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/index.jsx';
import { expandRef, getQuran } from '../lib/data.js';

/**
 * Renders the ayat a story cites: the Arabic, then the translation in whatever
 * language the reader has selected. Arabic readers get the Arabic alone, since
 * the "translation" edition for them is the same text.
 *
 * Both payloads are fetched once and cached by lib/data, so moving between
 * stories does not re-download them.
 */
export default function AyahList({ references }) {
  const { lang, t } = useI18n();
  const [arabic, setArabic] = useState(null);
  const [translation, setTranslation] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    Promise.all([getQuran('ar'), lang === 'ar' ? Promise.resolve(null) : getQuran(lang)])
      .then(([ar, tr]) => {
        if (!alive) return;
        setArabic(ar);
        setTranslation(tr);
        setLoading(false);
      })
      .catch(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [lang]);

  if (!references?.length) return null;
  if (loading) return <p className="muted">{t('common.loading')}</p>;
  if (!arabic) return null;

  const surahLabel = (num) => {
    const s = (translation?.surahs || arabic.surahs)[num] || arabic.surahs[num];
    if (!s) return `${num}`;
    return lang === 'ar' ? s.name : `${s.englishName}`;
  };

  return (
    <div className="ayah-list">
      {references.map((ref) => {
        const ayat = expandRef(ref).filter((a) => arabic.ayat[a]);
        if (!ayat.length) return null;
        const surahNum = Number(ref.split(':')[0]);

        return (
          <section className="ayah-card" key={ref}>
            <header className="ayah-head">
              <span className="ayah-surah">{surahLabel(surahNum)}</span>
              <span className="ayah-ref" dir="ltr">{ref}</span>
            </header>

            {ayat.map((a) => (
              <div className="ayah" key={a}>
                <p className="ayah-ar" lang="ar" dir="rtl">
                  {arabic.ayat[a]}
                  <span className="ayah-num" aria-hidden="true">
                    {a.split(':')[1]}
                  </span>
                </p>
                {translation?.ayat[a] && (
                  <p className="ayah-tr" lang={lang}>
                    {translation.ayat[a]}
                  </p>
                )}
              </div>
            ))}
          </section>
        );
      })}

      {(translation?.credit || arabic.credit) && (
        <p className="ayah-credit muted">
          {translation
            ? t('story.translationBy', { credit: translation.credit })
            : arabic.credit}
        </p>
      )}
    </div>
  );
}
