/**
 * Fetch helpers for the static payloads under public/data.
 *
 * Everything is cached by URL so navigating back to a chapter or article is
 * instant, and in-flight requests are de-duplicated — React StrictMode mounts
 * effects twice in development and we do not want two fetches for one view.
 */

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

export const getSite = () => getJson('/data/site.json');
export const getHome = () => getJson('/data/home.json');
export const getFacts = () => getJson('/data/facts.json');
export const getReminders = () => getJson('/data/reminders.json');
export const getAkhlaqIndex = () => getJson('/data/akhlaq/index.json');
export const getAkhlaqArticle = (slug) => getJson(`/data/akhlaq/${slug}.json`);
export const getBook = (slug) => getJson(`/data/hadith/${slug}/index.json`);
export const getChapter = (slug, num) => getJson(`/data/hadith/${slug}/ch-${num}.json`);
export const getPage = (name) => getJson(`/data/pages/${name}.json`);

export const bookIcon = (icon) => `/assets/images/${icon}`;
