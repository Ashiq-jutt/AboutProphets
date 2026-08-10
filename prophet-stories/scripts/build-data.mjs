/**
 * Builds the payloads the app fetches, from data/prophets.json plus whatever
 * stories have been ingested into data/stories/.
 *
 * Output:
 *   public/data/index.json          prophet list + which stories exist
 *   public/data/stories/<slug>.json one story
 *   public/data/search.json         compact search rows across all stories
 *
 * Runs cleanly with zero stories present — the app then shows the full prophet
 * list with each entry marked as awaiting content, rather than breaking.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const DATA = path.join(ROOT, 'data');
const STORIES = path.join(DATA, 'stories');
const OUT = path.join(ROOT, 'public', 'data');

const { prophets } = JSON.parse(fs.readFileSync(path.join(DATA, 'prophets.json'), 'utf8'));
const EDITIONS_DIR = path.join(DATA, 'quran', 'editions');

function write(rel, data) {
  const p = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(data), 'utf8');
}

const textOf = (b) => b.text || (b.items || []).join(' ') || '';

/** "2:30-39" -> ["2:30", ..., "2:39"]; "2:30" -> ["2:30"]. Ranges are capped. */
function expandRef(ref, max = 12) {
  const m = String(ref).match(/^(\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?$/);
  if (!m) return [];
  const surah = Number(m[1]);
  const from = Number(m[2]);
  const to = m[3] ? Math.min(Number(m[3]), from + max - 1) : from;
  const out = [];
  for (let a = from; a <= to; a++) out.push(`${surah}:${a}`);
  return out;
}

fs.rmSync(OUT, { recursive: true, force: true });

const LANG_ORDER = ['en', 'ar', 'ur', 'hi', 'fa'];

/** Which languages have any story files at all. */
const langs = fs.existsSync(STORIES)
  ? fs.readdirSync(STORIES, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort((a, b) => LANG_ORDER.indexOf(a) - LANG_ORDER.indexOf(b))
  : [];

const readStory = (lang, slug) => {
  const f = path.join(STORIES, lang, `${slug}.json`);
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
};

const entries = [];
const searchRows = {};          // lang -> rows
for (const l of langs) searchRows[l] = [];
let withStory = 0;

for (const p of prophets) {
  const available = [];
  let excerpt = '';
  let wordCount = 0;
  let references = [];

  for (const lang of langs) {
    const story = readStory(lang, p.slug);
    if (!story) continue;
    const blocks = story.blocks || [];
    available.push(lang);

    write(`stories/${lang}/${p.slug}.json`, {
      ...p,
      lang,
      title: story.title || p.en,
      blocks,
      references: story.references || [],
      wordCount: story.wordCount || 0,
      source: story.source || '',
    });

    // one search row per passage, per language
    blocks.forEach((b, i) => {
      const text = textOf(b);
      if (text.length > 30) searchRows[lang].push([p.slug, i, text]);
    });

    // the English text drives the card copy and the ayah slicing
    if (lang === 'en' || !references.length) {
      references = story.references || references;
      wordCount = story.wordCount || wordCount;
      excerpt = (blocks.find((b) => b.type === 'p')?.text || '').slice(0, 220);
    }
  }

  const hasStory = available.length > 0;
  if (hasStory) withStory += 1;

  entries.push({
    ...p,
    hasStory,
    languages: available,
    excerpt,
    wordCount,
    referenceCount: references.length,
    references,
  });
}

for (const lang of langs) write(`search/${lang}.json`, searchRows[lang]);

// ------------------------------------------------------------------ quran

/**
 * Slices the cited ayat out of the cached editions, one payload per language,
 * so a reader downloads the Arabic plus their own language and nothing else.
 */
function buildQuran(referencedRefs) {
  if (!fs.existsSync(EDITIONS_DIR)) {
    console.log('Quran:    no editions cached — run `node scripts/fetch-quran.mjs`');
    return { langs: [], ayatCount: 0 };
  }

  // every individual ayah the stories point at, ranges expanded
  const wanted = new Set();
  for (const ref of referencedRefs) for (const a of expandRef(ref)) wanted.add(a);

  const langs = [];
  let ayatCount = 0;

  for (const file of fs.readdirSync(EDITIONS_DIR)) {
    if (!file.endsWith('.json')) continue;
    const ed = JSON.parse(fs.readFileSync(path.join(EDITIONS_DIR, file), 'utf8'));

    const ayat = {};
    const surahs = {};
    for (const ref of wanted) {
      const text = ed.ayat[ref];
      if (!text) continue;
      ayat[ref] = text;
      const surahNum = Number(ref.split(':')[0]);
      if (ed.surahs[surahNum]) surahs[surahNum] = ed.surahs[surahNum];
    }

    write(`quran/${ed.lang}.json`, {
      lang: ed.lang,
      edition: ed.edition,
      credit: ed.credit,
      surahs,
      ayat,
    });
    langs.push(ed.lang);
    ayatCount = Math.max(ayatCount, Object.keys(ayat).length);
  }

  console.log(`Quran:    ${ayatCount} ayat × ${langs.length} languages (${langs.join(', ')})`);
  return { langs, ayatCount };
}

const allRefs = new Set();
for (const e of entries) for (const r of e.references || []) allRefs.add(r);
const quran = buildQuran(allRefs);

write('index.json', {
  builtAt: new Date().toISOString(),
  count: prophets.length,
  withStory,
  quranLangs: quran.langs,
  storyLangs: langs,
  prophets: entries.map(({ references, ...card }) => card),
});


console.log(`Prophets: ${prophets.length}`);
console.log(`Stories:  ${withStory} present, ${prophets.length - withStory} awaiting content`);
for (const l of langs) {
  const n = entries.filter((e) => e.languages.includes(l)).length;
  console.log(`  ${l}: ${String(n).padStart(2)} / ${prophets.length} stories, ${searchRows[l].length} passages`);
}
console.log(`Wrote ${OUT}`);

if (withStory === 0) {
  console.log(
    '\nNo story content yet. Add it with:\n' +
    '  node scripts/ingest.mjs --from-html ./raw     (pages saved from your browser)\n' +
    '  node scripts/ingest.mjs --status              (see what is missing)'
  );
}
