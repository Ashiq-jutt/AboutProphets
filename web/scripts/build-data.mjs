/**
 * Turns the raw scrape in ../files into the static payloads the app fetches.
 *
 * The raw data is ~87MB, far too much to bundle. Everything here is written as
 * small, individually fetchable JSON files under public/data so a page only
 * pays for what it shows:
 *
 *   data/site.json                 books, nav, counts          (small, eager)
 *   data/home.json                 homepage sections           (small, eager)
 *   data/facts.json                48 quick facts
 *   data/reminders.json            50 reminder posters
 *   data/akhlaq/index.json         108 article cards
 *   data/akhlaq/<slug>.json        one article body
 *   data/pages/<name>.json         privacy / terms / sadaqah / volunteer
 *   data/hadith/<book>/index.json  book intro + chapter (topic) list
 *   data/hadith/<book>/ch-<n>.json one chapter of hadith
 *   data/hadith/<book>/search-en.json  compact search shard, latin script
 *   data/hadith/<book>/search-ar.json  compact search shard, arabic script
 *
 * Search shards are split by script so a query only ever pulls the index it can
 * actually match against — an Arabic query never downloads the English text.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const SRC = path.join(ROOT, 'files');
const PUB = path.resolve(HERE, '..', 'public');
const DATA = path.join(PUB, 'data');

const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const exists = (p) => fs.existsSync(p);

function write(rel, data) {
  const p = path.join(DATA, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(data), 'utf8');
  return fs.statSync(p).size;
}

function copyDir(from, to) {
  if (!exists(from)) return 0;
  fs.mkdirSync(to, { recursive: true });
  let n = 0;
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    const s = path.join(from, entry.name);
    const d = path.join(to, entry.name);
    if (entry.isDirectory()) n += copyDir(s, d);
    else {
      fs.copyFileSync(s, d);
      n += 1;
    }
  }
  return n;
}

const fmt = (bytes) =>
  bytes > 1e6 ? `${(bytes / 1e6).toFixed(1)}MB` : `${Math.max(1, Math.round(bytes / 1024))}KB`;

// Book slug -> the icon the original site uses for it.
const BOOK_ICON = {
  bukhari: 'bukhari.svg',
  muslim: 'muslim.svg',
  abudawud: 'abudawud.svg',
  tirmidhi: 'tirmidhi.svg',
  nasai: 'nasai.svg',
  ibnmajah: 'ibnmajah.svg',
  mishkat: 'mishkat.svg',
  ahmad: 'ahmad.svg',
  bulugh: 'bulugh.svg',
  shamail: 'shamail.svg',
  adab: 'adab.svg',
  nawawi40: 'nawawi40.svg',
  qudsi40: 'hadith_qudsi.svg',
  riyadussalihin: 'riyad_as_saliheen.svg',
  targhib: 'targhib.svg',
  malik: 'malik.svg',
};

// The order the books appear in on the original homepage / nav.
const BOOK_ORDER = [
  'bukhari', 'muslim', 'abudawud', 'tirmidhi', 'nasai', 'ibnmajah',
  'mishkat', 'ahmad', 'bulugh', 'shamail', 'adab', 'nawawi40',
  'qudsi40', 'riyadussalihin', 'targhib', 'malik',
];

const hasArabic = (s) => /[؀-ۿݐ-ݿ]/.test(s);

function chapterFiles(bookDir) {
  const dir = path.join(bookDir, 'chapters');
  if (!exists(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /^\d+\.json$/.test(f))
    .map((f) => ({ num: Number(f.replace('.json', '')), file: path.join(dir, f) }))
    .sort((a, b) => a.num - b.num);
}

// --------------------------------------------------------------- hadith

function buildHadith() {
  const books = [];
  let grandTotal = 0;
  let searchBytes = 0;

  const dirs = fs
    .readdirSync(path.join(SRC, 'hadith'), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort((a, b) => {
      const ia = BOOK_ORDER.indexOf(a);
      const ib = BOOK_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

  for (const slug of dirs) {
    const bookDir = path.join(SRC, 'hadith', slug);
    const idxPath = path.join(bookDir, 'index.json');
    if (!exists(idxPath)) continue;
    const idx = read(idxPath);

    const chapters = [];
    const searchEn = [];
    const searchAr = [];
    let total = 0;

    for (const { num, file } of chapterFiles(bookDir)) {
      const ch = read(file);
      const hadiths = ch.hadiths || [];
      total += hadiths.length;

      // one file per chapter — this is what the reader actually fetches
      write(`hadith/${slug}/ch-${num}.json`, {
        book: slug,
        chapterNum: num,
        title: ch.title || '',
        topic: ch.topic || '',
        topicAr: ch.topicAr || '',
        chapterTitles: (ch.chapterTitles || []).filter(
          (t) => t && !/^Chapter\s*\d+\s*:?\s*$/i.test(t)
        ),
        hadithCount: hadiths.length,
        hadiths: hadiths.map((h, i) => ({
          n: h.number ?? i + 1,
          id: h.id ?? null,
          title: h.title || '',
          narration: h.narration || '',
          en: h.english || '',
          ar: h.arabic || '',
          grade: (h.grade || '').replace(/^Grade:\s*/i, '').trim(),
          ref: (h.reference || '').replace(/^REFERENCE:\s*/i, '').trim(),
          segments: h.segments || null,
        })),
      });

      // compact search rows: [chapterNum, hadithNumber, text, reference]
      for (const [i, h] of hadiths.entries()) {
        const n = h.number ?? i + 1;
        const ref = (h.reference || '').replace(/^REFERENCE:\s*/i, '').trim();
        if (h.english) searchEn.push([num, n, h.english, ref]);
        if (h.arabic) searchAr.push([num, n, h.arabic, ref]);
      }

      chapters.push({ num, count: hadiths.length });
    }

    grandTotal += total;

    // Topic names come from the book's landing page, but that page paginates on
    // some books (targhib lists 14 of 68). Drive the list off the chapter files
    // we actually have and layer the scraped names on top, so no chapter is
    // ever hidden just because its name was on page 2.
    const named = new Map((idx.topics || []).map((t) => [t.chapterNum, t]));
    const withFile = new Map(chapters.map((c) => [c.num, c]));

    // Union of both sources, so a book keeps its chapter listing even when the
    // source site refuses to serve the chapters themselves (malik, qudsi40) and
    // a chapter is never hidden because the landing page paginated (targhib).
    const allNums = [...new Set([...named.keys(), ...withFile.keys()])].sort((a, b) => a - b);
    const topics = allNums.map((num) => {
      const t = named.get(num);
      const c = withFile.get(num);
      const ch = c ? read(path.join(bookDir, 'chapters', `${num}.json`)) : null;
      return {
        no: t?.no || String(num).padStart(2, '0'),
        chapterNum: num,
        // fall back to the chapter page's own topic heading when the landing
        // page never listed this chapter
        title: t?.title || ch?.topic || '',
        titleAr: t?.titleAr || ch?.topicAr || '',
        range: t?.range || '',
        count: c ? c.count : 0,
        // false when the source never served this chapter, so the book page can
        // render it as a listed-but-unavailable row instead of a dead link
        hasFile: Boolean(c),
      };
    });

    write(`hadith/${slug}/index.json`, {
      slug,
      name: idx.name,
      nameAr: idx.nameAr,
      heading: idx.heading || idx.name,
      headingAr: idx.headingAr || idx.nameAr,
      topicsHeading: idx.topicsHeading || '',
      introBlocks: idx.introBlocks || [],
      icon: BOOK_ICON[slug] || 'bukhari.svg',
      expected: idx.count,
      scraped: total,
      chapterCount: topics.length,
      topics,
    });

    if (searchEn.length) searchBytes += write(`hadith/${slug}/search-en.json`, searchEn);
    if (searchAr.length) searchBytes += write(`hadith/${slug}/search-ar.json`, searchAr);

    books.push({
      slug,
      name: idx.name,
      nameAr: idx.nameAr,
      icon: BOOK_ICON[slug] || 'bukhari.svg',
      expected: idx.count,
      count: total,
      chapterCount: topics.length,
      available: total > 0,
    });

    console.log(
      `  ${total > 0 ? 'ok ' : 'GAP'} ${slug.padEnd(16)} ${String(total).padStart(6)} hadith, ${String(topics.length).padStart(3)} chapters`
    );
  }

  console.log(`  search shards: ${fmt(searchBytes)} total (fetched lazily, split by script)`);
  return { books, grandTotal };
}

// --------------------------------------------------------------- akhlaq

function buildAkhlaq() {
  const idxPath = path.join(SRC, 'akhlaq', 'index.json');
  if (!exists(idxPath)) return { count: 0 };
  const idx = read(idxPath);
  const cards = [];

  for (const a of idx.articles) {
    const slug = a.slug || a.url.split('/').pop();
    const p = path.join(SRC, 'akhlaq', 'articles', `${slug}.json`);
    if (!exists(p)) continue;
    const art = read(p);
    const blocks = art.blocks || [];

    write(`akhlaq/${slug}.json`, {
      slug,
      id: art.id ?? null,
      url: art.url,
      title: art.title || a.title,
      author: art.author || '',
      blocks,
      wordCount: art.wordCount || 0,
    });

    const firstP = blocks.find((b) => b.type === 'p');
    const firstQ = blocks.find((b) => b.type === 'quote');
    cards.push({
      slug,
      id: art.id ?? null,
      title: (art.title || a.title || '').trim(),
      excerpt: (firstP?.text || firstQ?.text || '').slice(0, 220),
      wordCount: art.wordCount || 0,
    });
  }

  cards.sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
  write('akhlaq/index.json', { count: cards.length, articles: cards });
  const empty = cards.filter((c) => c.wordCount === 0).length;
  console.log(`  akhlaq: ${cards.length} articles (${empty} still empty)`);
  return { count: cards.length, empty };
}

// ----------------------------------------------------------------- rest

function buildHome(books) {
  const h = read(path.join(SRC, 'homepage', 'data.json'));
  const facts = exists(path.join(SRC, 'facts', 'facts.json'))
    ? read(path.join(SRC, 'facts', 'facts.json')).facts
    : [];

  // Homepage facts carry references; the /facts page ones do too now. Merge and
  // de-duplicate so the carousel has the full set.
  const seen = new Set();
  const quickFacts = [];
  for (const f of [...(h.quickFacts || []), ...facts]) {
    const key = f.fact.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    quickFacts.push({ fact: f.fact.trim(), reference: (f.reference || '').trim() });
  }

  write('home.json', {
    title: h.title,
    intro: h.intro || [],
    quickFacts,
    featuredAkhlaq: (h.featuredAkhlaq || []).map((a) => ({
      slug: a.url.split('/').pop(),
      title: a.title,
    })),
    reminderImages: (h.reminderImages || []).map((u) => u.replace(/^\/+/, '/').replace(/\/{2,}/g, '/')),
    books,
  });
  console.log(`  home: ${h.intro?.length || 0} intro paragraphs, ${quickFacts.length} quick facts`);
  return quickFacts;
}

function buildFacts() {
  const p = path.join(SRC, 'facts', 'facts.json');
  if (!exists(p)) return 0;
  const d = read(p);
  write('facts.json', d);
  const withRef = d.facts.filter((f) => f.reference).length;
  console.log(`  facts: ${d.count} (${withRef} with reference)`);
  return d.count;
}

function buildReminders() {
  const p = path.join(SRC, 'reminders', 'reminders.json');
  if (!exists(p)) return 0;
  const d = read(p);
  const images = (d.images || [])
    .filter((i) => i.localPath)
    .map((i) => ({
      src: `/assets/images/reminders/${i.filename}`,
      filename: i.filename,
      // filenames are yyyymmddhhmmss — use it to sort newest first
      date: /^(\d{4})(\d{2})(\d{2})/.test(i.filename)
        ? i.filename.slice(0, 8).replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')
        : '',
    }))
    .sort((a, b) => b.filename.localeCompare(a.filename));
  write('reminders.json', { count: images.length, images });
  console.log(`  reminders: ${images.length} posters`);
  return images.length;
}

function buildPages() {
  const dir = path.join(SRC, 'pages');
  if (!exists(dir)) return 0;
  let n = 0;
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.json')) continue;
    const d = read(path.join(dir, f));
    const name = f.replace('.json', '');
    write(`pages/${name}.json`, {
      name,
      url: d.url,
      title: (d.title || '').replace(/\s*[|-]\s*Prophet Muhammad.*$/i, '').trim(),
      paragraphs: (d.paragraphs || []).filter(Boolean),
    });
    n += 1;
  }
  console.log(`  pages: ${n}`);
  return n;
}

function buildAssets() {
  const from = path.join(SRC, 'images', 'assets', 'images');
  const to = path.join(PUB, 'assets', 'images');
  const n = copyDir(from, to);
  console.log(`  assets: ${n} image files copied`);
  return n;
}

// ------------------------------------------------------------------ main

console.log('Building static data from', SRC);
if (!exists(SRC)) {
  console.error('ERROR: ../files not found. Run the scraper first.');
  process.exit(1);
}
fs.rmSync(DATA, { recursive: true, force: true });

const { books, grandTotal } = buildHadith();
const akhlaq = buildAkhlaq();
buildHome(books);
const factCount = buildFacts();
const reminderCount = buildReminders();
buildPages();
buildAssets();

write('site.json', {
  builtAt: new Date().toISOString(),
  source: 'https://www.prophetmuhammad.com',
  totals: {
    hadith: grandTotal,
    books: books.length,
    booksAvailable: books.filter((b) => b.available).length,
    akhlaq: akhlaq.count,
    facts: factCount,
    reminders: reminderCount,
  },
  books,
});

console.log(`\nTotal: ${grandTotal.toLocaleString()} hadith across ${books.length} books.`);
console.log('Wrote', DATA);
