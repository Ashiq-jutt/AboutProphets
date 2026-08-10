/** Fetch helpers for public/data, with per-URL caching and request de-duping. */

const cache = new Map();
const inflight = new Map();

export function getJson(url) {
  if (cache.has(url)) return Promise.resolve(cache.get(url));
  if (inflight.has(url)) return inflight.get(url);

  const p = fetch(url)
    .then((res) => {
      if (!res.ok) throw new Error(`${res.status} ${res.statusText} — ${url}`);
      return res.json();
    })
    .then((json) => {
      cache.set(url, json);
      inflight.delete(url);
      return json;
    })
    .catch((err) => {
      inflight.delete(url);
      throw err;
    });

  inflight.set(url, p);
  return p;
}

export const getIndex = () => getJson('/data/index.json');

/**
 * A story in the reader's language, falling back to English when that
 * translation does not exist yet.
 *
 * `available` comes from index.json, so we never probe with a request that
 * might be answered by the SPA fallback with an HTML page and a 200.
 *
 * Returns { story, lang, fellBack } so the page can tell the reader they are
 * looking at the English text.
 */
export function getStory(slug, lang = 'en', available = null) {
  const has = Array.isArray(available) ? available.includes(lang) : lang === 'en';
  const target = has ? lang : 'en';
  return getJson(`/data/stories/${target}/${slug}.json`).then((story) => ({
    story,
    lang: target,
    fellBack: target !== lang,
  }));
}

/** Search rows for one language; empty when that language has no stories. */
export const getSearchIndex = (lang = 'en') =>
  getJson(`/data/search/${lang}.json`).catch(() => []);

/**
 * Ayah text for one language. Missing payloads resolve to null rather than
 * throwing, so a story still renders if an edition was never fetched.
 */
export const getQuran = (lang) =>
  getJson(`/data/quran/${lang}.json`).catch(() => null);

/** "2:30-39" -> ["2:30", …, "2:39"]. Mirrors the expansion done at build time. */
export function expandRef(ref, max = 12) {
  const m = String(ref).match(/^(\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?$/);
  if (!m) return [];
  const surah = Number(m[1]);
  const from = Number(m[2]);
  const to = m[3] ? Math.min(Number(m[3]), from + max - 1) : from;
  const out = [];
  for (let a = from; a <= to; a++) out.push(`${surah}:${a}`);
  return out;
}
