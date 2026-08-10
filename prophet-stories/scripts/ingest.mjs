/**
 * Ingests prophet story content into data/stories/<slug>.json.
 *
 * myislam.org sits behind a Cloudflare bot challenge (`cf-mitigated: challenge`
 * on every path, including the sitemap and the WP REST API), so a plain fetch
 * cannot reach it and this tool does not try to defeat that. Two modes instead:
 *
 *   --from-html <dir>   Parse HTML you saved from your own browser session.
 *                       This is the mode that works today: open each story,
 *                       File > Save Page As, drop the .html files in one folder.
 *
 *   --live              Fetch directly. Use only against a source that actually
 *                       serves you — your own site, an export host, or
 *                       myislam.org if you have been granted API access.
 *                       Pass --base=<url> to point it somewhere.
 *
 * Either way the output is the same shape, so the app does not care where the
 * content came from.
 *
 * Usage:
 *   node scripts/ingest.mjs --from-html ./raw
 *   node scripts/ingest.mjs --live --base=https://example.org --path=/story-of-{slug}/
 *   node scripts/ingest.mjs --status          # what is present vs missing
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const DATA = path.join(ROOT, 'data');
const STORIES = path.join(DATA, 'stories');

const { prophets } = JSON.parse(fs.readFileSync(path.join(DATA, 'prophets.json'), 'utf8'));

// ------------------------------------------------------------- html utils

const ENTITIES = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”',
  mdash: '—', ndash: '–', hellip: '…', middot: '·',
};

function decodeHtml(str) {
  return String(str)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m);
}

function stripTags(html) {
  return decodeHtml(
    String(html).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')
  ).replace(/\s+/g, ' ').trim();
}

/** Drop everything that is chrome rather than content. */
function stripNonContent(html) {
  return String(html)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|nav|header|footer|aside|form|noscript|svg|iframe)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<div[^>]*class="[^"]*(?:sidebar|widget|related|share|comment|advert|newsletter|breadcrumb)[^"]*"[\s\S]*?<\/div>/gi, '');
}

/**
 * Find the main article body. Tries the usual semantic containers in order and
 * falls back to the largest block of prose on the page.
 */
function extractArticle(html) {
  const cleaned = stripNonContent(html);
  const candidates = [
    /<article\b[^>]*>([\s\S]*?)<\/article>/i,
    /<main\b[^>]*>([\s\S]*?)<\/main>/i,
    /<div[^>]*class="[^"]*(?:entry-content|post-content|article-body|content-area)[^"]*"[^>]*>([\s\S]*?)<\/div>\s*(?:<\/div>|<footer)/i,
  ];
  for (const re of candidates) {
    const m = cleaned.match(re);
    if (m && stripTags(m[1]).length > 400) return m[1];
  }
  return cleaned;
}

/** Turn article HTML into ordered, typed blocks — never raw markup. */
function toBlocks(html) {
  const blocks = [];
  const re = /<(p|h2|h3|h4|h5|blockquote|ul|ol)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const tag = m[1].toLowerCase();
    const inner = m[2];

    if (tag === 'ul' || tag === 'ol') {
      const items = [];
      const li = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
      let l;
      while ((l = li.exec(inner)) !== null) {
        const text = stripTags(l[1]);
        if (text) items.push(text);
      }
      if (items.length) blocks.push({ type: 'list', ordered: tag === 'ol', items });
    } else if (tag === 'blockquote') {
      const text = stripTags(inner);
      if (text) blocks.push({ type: 'quote', text, cite: '' });
    } else if (tag === 'p') {
      const text = stripTags(inner);
      if (text.length > 1) blocks.push({ type: 'p', text });
    } else {
      const text = stripTags(inner);
      if (text) blocks.push({ type: 'heading', level: Number(tag[1]), text });
    }
  }
  return blocks;
}

function extractTitle(html) {
  const h1 = html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1) return stripTags(h1[1]);
  const title = html.match(/<title>([^<]*)<\/title>/i);
  return title ? decodeHtml(title[1]).split('|')[0].trim() : '';
}

/**
 * Ayah references written inline as "2:30" or "2:30-39". Ranges are kept whole
 * so the story page can show the full passage rather than just its first verse.
 */
function extractReferences(blocks) {
  const refs = new Set();
  const re = /\b(\d{1,3}):(\d{1,3})(?:-(\d{1,3}))?\b/g;
  for (const b of blocks) {
    const text = b.text || (b.items || []).join(' ');
    if (!text) continue;
    let m;
    while ((m = re.exec(text)) !== null) {
      const surah = Number(m[1]);
      const from = Number(m[2]);
      const to = m[3] ? Number(m[3]) : null;
      if (surah < 1 || surah > 114) continue;
      // ignore a malformed range like 12:90-5
      refs.add(to && to > from ? `${surah}:${from}-${to}` : `${surah}:${from}`);
    }
  }
  return [...refs].slice(0, 60);
}

// ----------------------------------------------------------------- writing

/** Stories are stored per language: data/stories/<lang>/<slug>.json */
function writeStory(slug, story, lang = 'en') {
  const dir = path.join(STORIES, lang);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${slug}.json`), JSON.stringify(story, null, 2), 'utf8');
}

function buildStory(slug, title, blocks, source) {
  const words = blocks.reduce(
    (n, b) => n + (b.text || (b.items || []).join(' ')).split(/\s+/).filter(Boolean).length,
    0
  );
  return {
    slug,
    title,
    blocks,
    references: extractReferences(blocks),
    wordCount: words,
    source,
    ingestedAt: new Date().toISOString(),
  };
}

// -------------------------------------------------------------- from-html

/** Guess which prophet a saved file belongs to, by filename then by content. */
function matchProphet(filename, html) {
  const hay = filename.toLowerCase().replace(/[^a-z]/g, '');
  const direct = prophets.find((p) => hay.includes(p.slug.replace(/-/g, '')));
  if (direct) return direct;

  const title = extractTitle(html).toLowerCase();
  const byTitle = prophets.find(
    (p) => title.includes(p.en.toLowerCase()) || (p.alsoKnownAs && title.includes(p.alsoKnownAs.toLowerCase()))
  );
  return byTitle ?? null;
}

function fromHtml(dir) {
  const abs = path.resolve(process.cwd(), dir);
  if (!fs.existsSync(abs)) {
    console.error(`No such directory: ${abs}`);
    process.exit(1);
  }

  const files = fs.readdirSync(abs).filter((f) => /\.html?$/i.test(f));
  if (!files.length) {
    console.error(`No .html files in ${abs}`);
    process.exit(1);
  }

  console.log(`Reading ${files.length} saved page(s) from ${abs}\n`);
  let ok = 0;
  const unmatched = [];

  for (const file of files) {
    const html = fs.readFileSync(path.join(abs, file), 'utf8');
    const prophet = matchProphet(file, html);
    if (!prophet) {
      unmatched.push(file);
      continue;
    }
    const blocks = toBlocks(extractArticle(html));
    if (!blocks.length) {
      console.log(`  skip  ${file} — no prose found`);
      continue;
    }
    const story = buildStory(prophet.slug, extractTitle(html) || prophet.en, blocks, `local:${file}`);
    story.lang = 'en';
    writeStory(prophet.slug, story, 'en');
    ok += 1;
    console.log(`  ok    ${prophet.slug.padEnd(12)} ${story.wordCount} words, ${story.references.length} refs  (${file})`);
  }

  if (unmatched.length) {
    console.log(`\n  Could not match ${unmatched.length} file(s) to a prophet:`);
    for (const f of unmatched) console.log(`    ${f}`);
    console.log('  Rename them to include the prophet slug, e.g. yusuf.html');
  }
  console.log(`\nIngested ${ok} stor${ok === 1 ? 'y' : 'ies'}.`);
}

// ------------------------------------------------------------------- live

async function live(base, pattern) {
  const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
  let ok = 0;
  const blocked = [];

  for (const p of prophets) {
    const url = base.replace(/\/$/, '') + pattern.replace('{slug}', p.slug);
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/html' } });
      if (!res.ok) {
        // A challenge means the host is refusing automated access. Report it
        // and move on — do not try to work around it.
        const challenge = res.headers.get('cf-mitigated') || (res.status === 403 ? 'forbidden' : '');
        blocked.push({ slug: p.slug, status: res.status, challenge });
        console.log(`  ${res.status.toString().padEnd(4)} ${p.slug}${challenge ? ` (${challenge})` : ''}`);
        continue;
      }
      const html = await res.text();
      const blocks = toBlocks(extractArticle(html));
      if (!blocks.length) {
        console.log(`  skip  ${p.slug} — no prose found`);
        continue;
      }
      writeStory(p.slug, { ...buildStory(p.slug, extractTitle(html) || p.en, blocks, url), lang: 'en' }, 'en');
      ok += 1;
      console.log(`  ok    ${p.slug}`);
    } catch (e) {
      blocked.push({ slug: p.slug, status: 0, challenge: e.message });
      console.log(`  err   ${p.slug}: ${e.message}`);
    }
    await new Promise((r) => setTimeout(r, 600));
  }

  console.log(`\nIngested ${ok} of ${prophets.length}.`);
  if (blocked.length) {
    console.log(
      `${blocked.length} were refused by the host. If these are Cloudflare challenges, the site is ` +
      `declining automated access — use --from-html with pages saved from your browser instead.`
    );
  }
}

// --------------------------------------------------------------- authored

/**
 * Parses the markdown in data/authored/ into the same block shape as the HTML
 * path. This is the source of the text that ships with the project: original
 * prose written from the Qur'anic narrative, not copied from anywhere.
 *
 * Supported: `# Title`, `## Heading`, `> quote`, `- list`, blank-line-separated
 * paragraphs. Verse references written inline as 12:4 are picked up
 * automatically by extractReferences().
 */
function parseMarkdown(md) {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let title = '';
  let para = [];
  let list = [];
  let quote = [];

  const flushPara = () => {
    if (!para.length) return;
    blocks.push({ type: 'p', text: para.join(' ').trim() });
    para = [];
  };
  const flushList = () => {
    if (!list.length) return;
    blocks.push({ type: 'list', ordered: false, items: list.slice() });
    list = [];
  };
  const flushQuote = () => {
    if (!quote.length) return;
    blocks.push({ type: 'quote', text: quote.join(' ').trim(), cite: '' });
    quote = [];
  };
  const flushAll = () => {
    flushPara();
    flushList();
    flushQuote();
  };

  for (const raw of lines) {
    const line = raw.trim();

    if (!line) {
      flushAll();
      continue;
    }
    if (line.startsWith('# ')) {
      flushAll();
      title = line.slice(2).trim();
      continue;
    }
    if (/^#{2,4}\s/.test(line)) {
      flushAll();
      const level = line.match(/^(#{2,4})/)[1].length;
      blocks.push({ type: 'heading', level, text: line.replace(/^#{2,4}\s/, '').trim() });
      continue;
    }
    if (line.startsWith('> ')) {
      flushPara();
      flushList();
      quote.push(line.slice(2).trim());
      continue;
    }
    if (/^[-*]\s/.test(line)) {
      flushPara();
      flushQuote();
      list.push(line.replace(/^[-*]\s/, '').trim());
      continue;
    }
    flushList();
    flushQuote();
    para.push(line);
  }
  flushAll();

  return { title, blocks };
}

/**
 * Reads data/authored/<lang>/<slug>.md for every language present. English is
 * the reference text; the other languages are translations of it, and any that
 * are missing simply fall back to English in the app.
 *
 *   node scripts/ingest.mjs --authored          # every language found
 *   node scripts/ingest.mjs --authored --lang=ur
 */
function fromAuthored(onlyLang) {
  const root = path.join(DATA, 'authored');
  if (!fs.existsSync(root)) {
    console.error(`No such directory: ${root}`);
    process.exit(1);
  }

  const langs = fs
    .readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .filter((l) => !onlyLang || l === onlyLang)
    .sort((a, b) => (a === 'en' ? -1 : b === 'en' ? 1 : a.localeCompare(b)));

  if (!langs.length) {
    console.error(onlyLang ? `No data/authored/${onlyLang}/ directory` : 'No language directories found');
    process.exit(1);
  }

  let total = 0;

  for (const lang of langs) {
    const dir = path.join(root, lang);
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md'));
    console.log(`\n${lang}  (${files.length} file${files.length === 1 ? '' : 's'})`);

    let ok = 0;
    for (const file of files) {
      const slug = file.replace(/\.md$/, '');
      const prophet = prophets.find((p) => p.slug === slug);
      if (!prophet) {
        console.log(`  skip  ${file} — no prophet with slug "${slug}"`);
        continue;
      }
      const { title, blocks } = parseMarkdown(fs.readFileSync(path.join(dir, file), 'utf8'));
      if (!blocks.length) {
        console.log(`  skip  ${file} — empty`);
        continue;
      }
      const story = buildStory(prophet.slug, title || prophet.en, blocks, 'authored');
      story.lang = lang;
      writeStory(prophet.slug, story, lang);
      ok += 1;
    }
    total += ok;
    console.log(`  ${ok}/${prophets.length} stories`);
  }

  console.log(`\nIngested ${total} stor${total === 1 ? 'y' : 'ies'} across ${langs.length} language(s).`);
}

// ----------------------------------------------------------------- status

function status() {
  fs.mkdirSync(STORIES, { recursive: true });
  const langs = fs.existsSync(STORIES)
    ? fs.readdirSync(STORIES, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name)
    : [];

  if (!langs.length) {
    console.log(`Stories present: 0 / ${prophets.length}\n`);
    for (const p of prophets) console.log(`  missing ${p.slug.padEnd(12)} ${p.en}`);
    return;
  }

  const order = ['en', 'ar', 'ur', 'hi', 'fa'].filter((l) => langs.includes(l));
  const rest = langs.filter((l) => !order.includes(l));
  const cols = [...order, ...rest];

  console.log(`Coverage across ${cols.length} language(s)\n`);
  console.log(`  ${'prophet'.padEnd(13)}${cols.map((c) => c.padEnd(5)).join('')}`);

  const totals = Object.fromEntries(cols.map((c) => [c, 0]));
  for (const p of prophets) {
    const marks = cols.map((c) => {
      const here = fs.existsSync(path.join(STORIES, c, `${p.slug}.json`));
      if (here) totals[c] += 1;
      return (here ? 'ok' : '·').padEnd(5);
    });
    console.log(`  ${p.slug.padEnd(13)}${marks.join('')}`);
  }

  console.log('');
  for (const c of cols) console.log(`  ${c}: ${totals[c]} / ${prophets.length}`);
}

// ------------------------------------------------------------------- main

const args = process.argv.slice(2);
const flag = (name) => args.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');

if (args.includes('--authored')) {
  fromAuthored(flag('lang'));
} else if (args.includes('--from-html')) {
  const i = args.indexOf('--from-html');
  fromHtml(args[i + 1] ?? './raw');
} else if (args.includes('--live')) {
  const base = flag('base');
  if (!base) {
    console.error('--live needs --base=<url>, e.g. --base=https://example.org --path=/story-of-{slug}/');
    process.exit(1);
  }
  await live(base, flag('path') ?? '/{slug}/');
} else {
  status();
}
