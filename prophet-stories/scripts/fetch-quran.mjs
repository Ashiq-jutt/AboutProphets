/**
 * Downloads the Qur'an text and translations, so the story pages can show the
 * actual ayah rather than a bare "2:30" chip.
 *
 * Rather than one request per reference, this pulls each edition once as a
 * whole (five requests instead of several hundred) and caches it under
 * data/quran/editions/. build-data.mjs then slices out only the ayat the
 * stories actually cite.
 *
 * Source: api.alquran.cloud. Translation editions are credited in the output so
 * the app can display attribution.
 *
 * Usage:
 *   node scripts/fetch-quran.mjs           # fetch anything not already cached
 *   node scripts/fetch-quran.mjs --force   # re-download everything
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const CACHE = path.join(ROOT, 'data', 'quran', 'editions');

const API = 'https://api.alquran.cloud/v1/quran';

/**
 * One edition per language. The Arabic is the Uthmani script; the rest are
 * long-established translations served by the API.
 */
export const EDITIONS = [
  { lang: 'ar', id: 'quran-uthmani', credit: 'Uthmani script' },
  { lang: 'en', id: 'en.pickthall', credit: 'Marmaduke Pickthall' },
  { lang: 'ur', id: 'ur.jalandhry', credit: 'Fateh Muhammad Jalandhry' },
  { lang: 'hi', id: 'hi.farooq', credit: 'Muhammad Farooq Khan & Muhammad Ahmed' },
  { lang: 'fa', id: 'fa.fooladvand', credit: 'Mohammad Mahdi Fooladvand' },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchEdition(edition, force) {
  const file = path.join(CACHE, `${edition.id}.json`);
  if (!force && fs.existsSync(file) && fs.statSync(file).size > 1000) {
    console.log(`  cached  ${edition.lang}  ${edition.id}`);
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  }

  process.stdout.write(`  fetch   ${edition.lang}  ${edition.id} …`);
  let lastErr;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`${API}/${edition.id}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (json.status !== 'OK' || !json.data?.surahs) throw new Error('unexpected payload');

      // flatten to { "2:30": text } plus the surah name table
      const ayat = {};
      const surahs = {};
      for (const s of json.data.surahs) {
        surahs[s.number] = {
          number: s.number,
          name: s.name,
          englishName: s.englishName,
          englishNameTranslation: s.englishNameTranslation,
        };
        for (const a of s.ayahs) ayat[`${s.number}:${a.numberInSurah}`] = a.text;
      }

      const payload = { edition: edition.id, lang: edition.lang, credit: edition.credit, surahs, ayat };
      fs.mkdirSync(CACHE, { recursive: true });
      fs.writeFileSync(file, JSON.stringify(payload), 'utf8');
      console.log(` ${Object.keys(ayat).length} ayat`);
      return payload;
    } catch (e) {
      lastErr = e;
      await sleep(1200 * (attempt + 1));
    }
  }
  console.log(` FAILED (${lastErr?.message})`);
  return null;
}

async function main() {
  const force = process.argv.includes('--force');
  console.log('Fetching Qur\'an editions from api.alquran.cloud\n');

  const results = [];
  for (const edition of EDITIONS) {
    const data = await fetchEdition(edition, force);
    if (data) results.push(edition.lang);
    await sleep(400);
  }

  console.log(`\nCached ${results.length}/${EDITIONS.length} editions: ${results.join(', ')}`);
  if (results.length < EDITIONS.length) {
    console.log('Re-run to retry the missing ones; build-data will use whatever is present.');
  }
}

// only run when invoked directly, so build-data can import EDITIONS
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
