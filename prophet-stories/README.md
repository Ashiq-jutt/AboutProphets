# Stories of the Prophets

A second, fully separate React app — its own dependencies, data pipeline, port
(5174) and storage keys. It shares nothing with the hadith site in `../web`, so
the two can run side by side without interfering.

The interface is available in **English, Arabic, Urdu, Hindi and Persian**, with
RTL for Arabic, Urdu and Persian.

## Run it

```bash
npm install
npm run dev        # builds data first, then Vite on :5174
npm run build      # production bundle into dist/
npm run preview    # serve dist/ on :4174
```

## Status: complete

All 25 prophets have full stories — roughly 15,000 words with about 385 Qur'an
verse references, searchable, in `data/authored/`.

### Where the text came from

**Not from myislam.org.** Every path on that host — including
`/sitemap_index.xml` and the WordPress REST API — returns `HTTP 403` with
`cf-mitigated: challenge`. That is a Cloudflare bot challenge: the site is
deliberately refusing automated clients. Defeating it would mean circumventing
an access control the site owner put in place, so this project does not attempt
it, and `--live` reports the refusal rather than working around it.

Instead, the shipped stories are **original prose written for this project from
the Qur'anic narrative**, which is public-domain source material. Every claim is
tied to a surah:ayah citation so it can be checked against the text.

> **Have this reviewed before you publish it.** This is religious content
> written by a general-purpose tool, not by a scholar. The verse references
> should be verified and the wording checked by someone qualified before it goes
> in front of readers. Where classical scholars differ (Dhul-Kifl's prophethood,
> the interpretation of Dawud's trial, Sulayman's horses), the text says so
> rather than picking a side, and it deliberately avoids *israiliyyat* —
> material from later tradition presented as if it were Qur'anic.

Edit any story in `data/authored/<slug>.md`, then:

```bash
node scripts/ingest.mjs --authored && npm run data
```

## Other ways to get content in

### Option 1 — pages saved from your own browser

Your browser passes the challenge because it is a real browser session. Open
each story, **File → Save Page As → Web Page, HTML Only**, and drop the files in
one folder:

```bash
node scripts/ingest.mjs --from-html ./raw
npm run data
```

Files are matched to prophets by filename first (`yusuf.html`), then by page
title, so name them after the prophet slug where you can. Anything unmatched is
listed at the end of the run.

The parser pulls `<article>` / `<main>` / `.entry-content`, drops nav, footer,
sidebar, share and comment blocks, and emits **typed blocks** — paragraph,
heading, quote, list — never raw HTML. Qur'an references like `12:4` are
detected and shown as chips on the story page.

### Option 2 — a source that serves you

```bash
node scripts/ingest.mjs --live --base=https://example.org --path=/story-of-{slug}/
```

Point this at your own site, an export host, or myislam.org **if you obtain
permission or API access from them** — worth asking, since the site is a dawah
project and may well say yes.

### Option 3 — write or license the text

The prophet list, structure and all five translations are already in place; the
app renders whatever `data/stories/<slug>.json` contains.

### Check progress at any time

```bash
node scripts/ingest.mjs --status
```

## Layout

```
data/prophets.json         the 25 prophets — names only, hand-authored
data/stories/<slug>.json   ingested story content (git-ignored)
scripts/ingest.mjs         --from-html | --live | --status
scripts/build-data.mjs     data/ -> public/data/
src/i18n/                  five locales + provider, no i18n dependency
src/pages/                 Home, Story, Search, Bookmarks, NotFound
```

Routes: `/`, `/prophets/:slug`, `/search`, `/bookmarks`.

Search runs client-side over one index of every passage, normalising Arabic for
tashkeel and the alef/ya variants, and deep-links to the exact paragraph.
