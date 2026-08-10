# Prophet Muhammad ﷺ — React build

A React rebuild of prophetmuhammad.com over the scraped data in `../files`,
with the interface available in **English, Arabic, Urdu, Hindi and Persian**
(RTL handled for Arabic, Urdu and Persian).

## Run it

```bash
npm install
npm run dev        # builds data first, then starts Vite on :5173
```

```bash
npm run build      # rebuilds data + production bundle into dist/
npm run preview    # serve dist/ on :4173
```

`npm run data` regenerates `public/data` and `public/assets` from `../files`.
Both directories are generated and git-ignored — the scrape in `../files` is the
source of truth.

## Routes

The source site's URLs are kept exactly, so existing links still resolve.

| Route | Page |
|---|---|
| `/` | Home — akhlaq, reminders, book grid, facts carousel, intro |
| `/hadith-search` | Full-text hadith search (English + Arabic) |
| `/bookmarks` | Saved hadith (local to the browser) |
| `/prophet-muhammad-akhlaq` | 108 akhlaq articles |
| `/prophet-muhammad-akhlaq/:slug` | One article |
| `/reminders` | 50 reminder posters, with a lightbox |
| `/facts` | 48 referenced quick facts |
| `/sadaqah`, `/volunteer` | Static pages |
| `/site/privacy`, `/site/terms` | Static pages |
| `/:book` | A hadith collection, e.g. `/bukhari` |
| `/:book/chapters/:num` | One chapter of hadith |

## How the data is served

The raw scrape is ~87 MB, far too much to bundle, so `scripts/build-data.mjs`
splits it into small payloads that are fetched on demand:

```
data/site.json                    book list + totals   (eager, ~3 KB)
data/home.json                    homepage sections
data/akhlaq/<slug>.json           one article
data/hadith/<book>/index.json     intro + chapter list
data/hadith/<book>/ch-<n>.json    one chapter
data/hadith/<book>/search-en.json compact search shard, latin
data/hadith/<book>/search-ar.json compact search shard, arabic
```

The JS bundle is ~69 KB gzipped; a page only ever downloads the chapter or
article it is showing.

### Search

`src/workers/search.worker.js` runs off the main thread. Shards are split by
script, so an Arabic query never downloads the English text and vice versa, and
results stream back per collection as each shard lands rather than waiting for
all sixteen. Arabic queries are normalised for tashkeel, tatweel and the
alef/ya/ta-marbuta variants people skip when typing, so a bare query still
matches vowelled source text.

Shards gzip well (the Bukhari Arabic shard is 8.5 MB raw → 1.5 MB gzipped).
**Serve this site with gzip or brotli enabled** — searching all collections
otherwise transfers a lot more than it needs to.

## Languages

`src/i18n/` holds the five locale files and a small provider — no i18n
dependency. Language is remembered per browser and is shareable via `?lang=ur`,
which keeps every page on the source site's original URL. `dir` and `lang` are
set on `<html>`, and each language gets an appropriate font (Nastaliq for Urdu,
Naskh for Arabic and Persian, Devanagari for Hindi).

**The interface is translated into all five languages. The hadith themselves are
Arabic and English only** — that is all the source site publishes, so there is no
Urdu, Hindi or Persian hadith text to show. The reader has an Arabic / English /
Both toggle.

## Known gaps in the source data

These are upstream problems, not scraper bugs. `scrape-fix.js --retry` re-checks
them; re-run it once the source site recovers.

| Collection | Status |
|---|---|
| Muwatta Imam Malik | 0 of 1,987 — every chapter URL returns **HTTP 500** |
| 40 Hadith Qudsi | 0 of 40 — chapter URL returns **HTTP 500** |
| Sunan Ibn Majah | 4,079 of 4,345 — chapter 1 returns HTTP 500 |
| Sahih Al Bukhari | 7,168 of 7,368 — chapters 89 and 96 are served empty |
| Musnad Ahmad | 846 of 853 — chapter 3 served empty |
| Jami' at-Tirmidhi | 3,975 — chapter 25 served empty |

Both affected collections still list their chapters, marked unavailable, so the
structure stays visible.
