#!/usr/bin/env node
/**
 * Repair scraper for prophetmuhammad.com
 *
 * The original scrape.js left several gaps. This script fixes the ones that are
 * fixable and records the ones that are broken upstream.
 *
 *   akhlaq   108 articles had empty bodies — the excerpt regex expected
 *            `</div></div><picture` which the real markup does not contain.
 *   targhib  68/821 hadith — this book nests plain `div.hadith` blocks instead
 *            of the `hadith_item container` blocks every other book uses.
 *   facts    48 facts had no reference — the reference lives in `.share-row .fc1`,
 *            not in a `.fact-ref` element.
 *   retry    chapters that came back empty or errored, so we can tell a parser
 *            bug apart from an upstream 500 / genuinely empty chapter.
 *
 * Usage:
 *   node scrape-fix.js              # everything
 *   node scrape-fix.js --akhlaq     # only akhlaq bodies
 *   node scrape-fix.js --targhib    # only targhib hadith
 *   node scrape-fix.js --facts      # only facts references
 *   node scrape-fix.js --retry      # only retry empty/errored chapters
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

const BASE = 'https://www.prophetmuhammad.com';
const OUT = path.join(__dirname, 'files');
const DELAY_MS = 250;
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ensureDir = (d) => fs.mkdirSync(d, { recursive: true });

function writeJson(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function writeText(filePath, text) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, text, 'utf8');
}

function fetchUrl(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { 'User-Agent': UA } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirects < 5) {
        res.resume();
        const next = new URL(res.headers.location, url).href;
        fetchUrl(next, redirects + 1).then(resolve).catch(reject);
        return;
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ body: Buffer.concat(chunks).toString('utf8'), status: res.statusCode }));
    });
    req.on('error', reject);
    req.setTimeout(60000, () => req.destroy(new Error(`Timeout: ${url}`)));
  });
}

/** Fetch with retries. Returns { html, status } — never throws on HTTP errors. */
async function get(url, attempts = 3) {
  let last = { html: '', status: 0 };
  for (let i = 0; i < attempts; i++) {
    try {
      const { body, status } = await fetchUrl(url);
      last = { html: body, status };
      if (status === 200) return last;
    } catch (e) {
      last = { html: '', status: 0, error: e.message };
    }
    if (i < attempts - 1) await sleep(800 * (i + 1));
  }
  return last;
}

// ---------------------------------------------------------------- html utils

const ENTITIES = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”',
  mdash: '—', ndash: '–', hellip: '…', middot: '·',
  laquo: '«', raquo: '»', deg: '°', eacute: 'é',
};

function decodeHtml(str) {
  return String(str)
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&([a-z]+);/gi, (m, name) => {
      const key = name.toLowerCase();
      return Object.prototype.hasOwnProperty.call(ENTITIES, key) ? ENTITIES[key] : m;
    });
}

function stripTags(html) {
  return decodeHtml(
    String(html)
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Keep the article's semantic structure but drop anything unsafe or
 * presentational. The site's article bodies use p / h2-h6 / blockquote /
 * ul / ol / li / strong / em / br, plus the odd inline <div> inside a
 * blockquote used as a citation line.
 */
const ALLOWED_TAGS = new Set([
  'p', 'br', 'strong', 'b', 'em', 'i', 'u', 'blockquote', 'div', 'span',
  'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'a', 'sup', 'sub', 'hr', 'table',
  'thead', 'tbody', 'tr', 'td', 'th',
]);

function sanitizeHtml(html) {
  return String(html)
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|form|input|button)\b[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?([a-z0-9]+)((?:\s[^>]*)?)>/gi, (match, tag, attrs) => {
      const name = tag.toLowerCase();
      if (!ALLOWED_TAGS.has(name)) return '';
      if (match.startsWith('</')) return `</${name}>`;
      // keep only href on anchors; drop every other attribute (incl. on* handlers)
      if (name === 'a') {
        const href = attrs.match(/\bhref\s*=\s*"([^"]*)"/i);
        const url = href ? href[1] : '';
        if (!url || /^\s*javascript:/i.test(url)) return '<a>';
        return `<a href="${url.replace(/"/g, '&quot;')}">`;
      }
      return `<${name}>`;
    })
    .replace(/\s*\n\s*\n\s*/g, '\n')
    .trim();
}

/** Split an article body into ordered, typed blocks for structured rendering. */
function htmlToBlocks(html) {
  const blocks = [];
  const re = /<(p|h2|h3|h4|h5|h6|blockquote|ul|ol)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const tag = m[1].toLowerCase();
    const inner = m[2];
    if (tag === 'ul' || tag === 'ol') {
      const items = [];
      const li = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
      let l;
      while ((l = li.exec(inner)) !== null) {
        const t = stripTags(l[1]);
        if (t) items.push(t);
      }
      if (items.length) blocks.push({ type: 'list', ordered: tag === 'ol', items });
    } else if (tag === 'blockquote') {
      // a trailing <div> inside a blockquote is the citation line
      const citeM = inner.match(/<div\b[^>]*>([\s\S]*?)<\/div>\s*$/i);
      const cite = citeM ? stripTags(citeM[1]) : '';
      const body = stripTags(citeM ? inner.slice(0, citeM.index) : inner);
      if (body || cite) blocks.push({ type: 'quote', text: body, cite });
    } else if (tag === 'p') {
      const text = stripTags(inner);
      if (text) blocks.push({ type: 'p', text, html: sanitizeHtml(inner) });
    } else {
      const text = stripTags(inner);
      if (text) blocks.push({ type: 'heading', level: Number(tag[1]), text });
    }
  }
  return blocks;
}

function blocksToMarkdown(blocks) {
  return blocks
    .map((b) => {
      if (b.type === 'heading') return `${'#'.repeat(Math.min(b.level, 6))} ${b.text}`;
      if (b.type === 'quote') return `> ${b.text}${b.cite ? `\n>\n> — *${b.cite}*` : ''}`;
      if (b.type === 'list') return b.items.map((it, i) => (b.ordered ? `${i + 1}. ${it}` : `- ${it}`)).join('\n');
      return b.text;
    })
    .join('\n\n');
}

// ---------------------------------------------------------------- 1. akhlaq

function parseAkhlaqArticle(html, url, fallbackTitle) {
  const titleM = html.match(/<div class="post-title"[^>]*>([\s\S]*?)<\/div>/i);
  const pageTitleM = html.match(/<title>([^<]*)<\/title>/i);
  const title =
    (titleM && stripTags(titleM[1])) ||
    (pageTitleM && decodeHtml(pageTitleM[1]).replace(/\s*[|-]\s*Prophet Muhammad.*$/i, '').trim()) ||
    fallbackTitle ||
    '';

  const byM = html.match(/<div class="post-by"[^>]*>([\s\S]*?)<\/div>/i);

  // The body is everything inside div.post-excerpt. Walk the tag stream to find
  // its matching close tag — the content contains nested divs, so a lazy regex
  // stops far too early (which is exactly what the original scraper did).
  const start = html.indexOf('<div class="post-excerpt">');
  let bodyHtml = '';
  if (start !== -1) {
    const from = start + '<div class="post-excerpt">'.length;
    const re = /<(\/?)div\b[^>]*>/gi;
    re.lastIndex = from;
    let depth = 1;
    let m;
    while ((m = re.exec(html)) !== null) {
      depth += m[1] ? -1 : 1;
      if (depth === 0) {
        bodyHtml = html.slice(from, m.index);
        break;
      }
    }
    if (!bodyHtml) bodyHtml = html.slice(from);
  }

  const blocks = htmlToBlocks(bodyHtml);
  const text = blocksToMarkdown(blocks);

  // hero image for the article, if the site set one via inline style
  const heroM = html.match(/class="post-img"[^>]*style="[^"]*url\(['"]?([^'")]+)['"]?\)/i);

  return {
    url,
    title,
    author: byM ? stripTags(byM[1]) : '',
    hero: heroM ? heroM[1] : '',
    blocks,
    html: sanitizeHtml(bodyHtml),
    text,
    paragraphs: blocks.filter((b) => b.type === 'p').map((b) => b.text),
    wordCount: text.split(/\s+/).filter(Boolean).length,
  };
}

async function fixAkhlaq() {
  console.log('\n=== Akhlaq article bodies ===');
  const indexPath = path.join(OUT, 'akhlaq', 'index.json');
  const index = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
  const articles = index.articles;
  const report = [];

  for (let i = 0; i < articles.length; i++) {
    const art = articles[i];
    const slug = art.url.split('/').pop();
    const { html, status } = await get(BASE + art.url);
    if (status !== 200) {
      console.log(`\n  [${i + 1}/${articles.length}] HTTP ${status} — ${slug}`);
      report.push({ slug, status, words: 0 });
      await sleep(DELAY_MS);
      continue;
    }
    const parsed = parseAkhlaqArticle(html, art.url, art.title);
    parsed.slug = slug;
    parsed.id = Number((slug.match(/_(\d+)$/) || [])[1]) || null;

    writeJson(path.join(OUT, 'akhlaq', 'articles', `${slug}.json`), parsed);
    writeText(path.join(OUT, 'akhlaq', 'articles', `${slug}.md`), `# ${parsed.title}\n\n${parsed.text}\n`);
    report.push({ slug, status, words: parsed.wordCount });
    process.stdout.write(`\r  [${i + 1}/${articles.length}] ${parsed.wordCount} words — ${slug.slice(0, 45)}      `);
    await sleep(DELAY_MS);
  }

  const empty = report.filter((r) => r.words === 0);
  console.log(`\n  Done: ${report.length - empty.length}/${report.length} articles have content.`);
  if (empty.length) console.log(`  Still empty: ${empty.map((e) => e.slug).join(', ')}`);

  // rebuild the index with word counts + ids so the app can show real excerpts
  const enriched = articles.map((a) => {
    const slug = a.url.split('/').pop();
    const p = path.join(OUT, 'akhlaq', 'articles', `${slug}.json`);
    let excerpt = '';
    let words = 0;
    if (fs.existsSync(p)) {
      const d = JSON.parse(fs.readFileSync(p, 'utf8'));
      words = d.wordCount || 0;
      const firstP = (d.blocks || []).find((b) => b.type === 'p');
      excerpt = firstP ? firstP.text.slice(0, 240) : '';
    }
    return { ...a, slug, id: Number((slug.match(/_(\d+)$/) || [])[1]) || null, excerpt, wordCount: words };
  });
  writeJson(indexPath, { count: enriched.length, articles: enriched });
  return report;
}

// --------------------------------------------------------------- 2. targhib

/**
 * Al-Targhib wal-Tarhib uses a flat run of `div.hadith` blocks, each holding
 * p.naration / p.ar / p.en / p.source (with the grade inside span.grd).
 * A hadith can carry several alternating ar/en pairs, so keep them in order.
 */
function parseTarghibChapter(html, chapterNum) {
  const pageTitleM = html.match(/<title>([^<]*)<\/title>/i);
  const chapterTitles = [];
  const ctRe = /class="chapter_title[^"]*"[^>]*>([\s\S]*?)<\/div>/gi;
  let ct;
  while ((ct = ctRe.exec(html)) !== null) {
    const t = stripTags(ct[1]);
    if (t) chapterTitles.push(t);
  }

  const topicM = html.match(/<div class="ttitle"[^>]*><h2>([\s\S]*?)<\/h2>/i);
  const topicArM = html.match(/<div class="ttitle_ar"[^>]*><h2>([\s\S]*?)<\/h2>/i);

  const hadiths = [];
  const container = html.slice(html.indexOf('<div class="hadith_container'));
  const blockRe = /<div class="hadith">([\s\S]*?)(?=<div class="hadith">|<\/div>\s*<\/div>\s*<div id="frm_suggest)/gi;
  let m;
  let n = 0;
  while ((m = blockRe.exec(container)) !== null) {
    const block = m[1];
    const naration = (block.match(/<p class="naration"[^>]*>([\s\S]*?)<\/p>/i) || [])[1];

    // preserve the interleaved arabic/english sequence
    const segments = [];
    const segRe = /<p class="(ar|en)"[^>]*>([\s\S]*?)<\/p>/gi;
    let s;
    while ((s = segRe.exec(block)) !== null) {
      const text = stripTags(s[2]);
      if (text) segments.push({ lang: s[1], text });
    }

    const sourceRaw = (block.match(/<p class="source"[^>]*>([\s\S]*?)<\/p>/i) || [])[1] || '';
    const gradeM = sourceRaw.match(/<span class="grd"[^>]*>([\s\S]*?)<\/span>/i);
    const grade = gradeM ? stripTags(gradeM[1]) : '';
    const source = stripTags(gradeM ? sourceRaw.replace(gradeM[0], '') : sourceRaw).replace(/,\s*$/, '');

    const english = segments.filter((x) => x.lang === 'en').map((x) => x.text).join(' ');
    const arabic = segments.filter((x) => x.lang === 'ar').map((x) => x.text).join(' ');
    if (!english && !arabic && !naration) continue;

    n += 1;
    hadiths.push({
      number: n,
      id: null,
      title: `Al-Targhib wal-Tarhib ${chapterNum}.${n}`,
      narration: naration ? stripTags(naration) : '',
      segments,
      english,
      arabic,
      grade,
      reference: source,
    });
  }

  return {
    bookSlug: 'targhib',
    chapterNum,
    title: pageTitleM ? decodeHtml(pageTitleM[1]).trim() : '',
    topic: topicM ? stripTags(topicM[1]) : '',
    topicAr: topicArM ? stripTags(topicArM[1]) : '',
    chapterTitles,
    hadithCount: hadiths.length,
    hadiths,
  };
}

async function fixTarghib() {
  console.log('\n=== Al-Targhib wal-Tarhib ===');
  const idx = JSON.parse(fs.readFileSync(path.join(OUT, 'hadith', 'targhib', 'index.json'), 'utf8'));
  let total = 0;
  for (let i = 0; i < idx.chapters.length; i++) {
    const url = idx.chapters[i];
    const chapterNum = Number(url.match(/chapters\/(\d+)/)[1]);
    const { html, status } = await get(BASE + url);
    if (status !== 200) {
      console.log(`\n  chapter ${chapterNum}: HTTP ${status}`);
      await sleep(DELAY_MS);
      continue;
    }
    const parsed = parseTarghibChapter(html, chapterNum);
    total += parsed.hadithCount;
    writeJson(path.join(OUT, 'hadith', 'targhib', 'chapters', `${chapterNum}.json`), parsed);
    process.stdout.write(`\r  chapter ${i + 1}/${idx.chapters.length} — ${total} hadith so far   `);
    await sleep(DELAY_MS);
  }
  console.log(`\n  Done: ${total} hadith (was 68, expected ~${idx.count}).`);
  return total;
}

// ----------------------------------------------------------------- 3. facts

function parseFactsPage(html) {
  const facts = [];
  const blocks = html.split('<div class="fact-outer">').slice(1);
  for (const block of blocks) {
    const factM = block.match(/<div class="fact"[^>]*>([\s\S]*?)<\/div>/i);
    const refM = block.match(/class="[^"]*\bfc1\b[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
    if (!factM) continue;
    const fact = stripTags(factM[1]);
    if (!fact) continue;
    facts.push({ fact, reference: refM ? stripTags(refM[1]) : '' });
  }
  return facts;
}

async function fixFacts() {
  console.log('\n=== Quick Facts (references) ===');
  const { html, status } = await get(`${BASE}/facts`);
  if (status !== 200) {
    console.log(`  HTTP ${status} — skipped`);
    return 0;
  }
  const facts = parseFactsPage(html);
  const withRef = facts.filter((f) => f.reference).length;
  writeJson(path.join(OUT, 'facts', 'facts.json'), { count: facts.length, facts });
  writeText(
    path.join(OUT, 'facts', 'facts.md'),
    `# Quick Facts about Prophet Muhammad ࿟\n\nTotal: ${facts.length}\n\n${facts
      .map((f, i) => `${i + 1}. ${f.fact}${f.reference ? `\n   — *${f.reference}*` : ''}`)
      .join('\n\n')}\n`
  );
  console.log(`  Done: ${facts.length} facts, ${withRef} now carry a reference (was 0).`);
  return facts.length;
}

// ------------------------------------------------------- 4. book landing pages

/**
 * The original scraper saved only the chapter URLs from each book's landing
 * page, throwing away the topic names, Arabic titles, hadith ranges and the
 * book's introduction text. All of that is needed to rebuild the book pages.
 */
function parseBookIndex(html, slug) {
  const headM = html.match(/<div class="head col-12 px-0"><h1>([\s\S]*?)<\/h1>/i);
  const subHeadM = html.match(/<div class="sub-head col-12 px-0"><h2>([\s\S]*?)<\/h2>/i);
  const preM = html.match(/<div class="pre-content">([\s\S]*?)<\/div>\s*(?:<span class="post-content"|<div class="topics)/i);
  const postM = html.match(/<span class="post-content">([\s\S]*?)<\/span>/i);
  const topicsHeadM = html.match(/<div class="topics_head"><h3>([\s\S]*?)<\/h3>/i);

  const topics = [];
  const blocks = html.split('<div class="topic_item');
  for (let i = 1; i < blocks.length; i++) {
    const b = blocks[i];
    const numM = b.match(/<div class="no">([\s\S]*?)<\/div>/i);
    const tM = b.match(/<div class="ttitle"[^>]*><h2>([\s\S]*?)<\/h2>/i);
    const tArM = b.match(/<div class="ttitle_ar"[^>]*><h2>([\s\S]*?)<\/h2>/i);
    const rangeM = b.match(/<div class="tofrom">([\s\S]*?)<\/div>/i);
    const urlM = b.match(/href="([^"]*chapters\/\d+)"/i);
    if (!urlM) continue;
    const url = urlM[1].startsWith('/') ? urlM[1] : `/${urlM[1]}`;
    topics.push({
      no: numM ? stripTags(numM[1]) : String(i),
      chapterNum: Number((url.match(/chapters\/(\d+)/) || [])[1]) || i,
      title: tM ? stripTags(tM[1]) : '',
      titleAr: tArM ? stripTags(tArM[1]) : '',
      range: rangeM ? stripTags(rangeM[1]) : '',
      url,
    });
  }

  return {
    slug,
    heading: headM ? stripTags(headM[1]) : '',
    headingAr: subHeadM ? stripTags(subHeadM[1]) : '',
    topicsHeading: topicsHeadM ? stripTags(topicsHeadM[1]) : '',
    introHtml: sanitizeHtml((preM ? preM[1] : '') + (postM ? postM[1] : '')),
    introBlocks: htmlToBlocks((preM ? preM[1] : '') + (postM ? postM[1] : '')),
    topics,
  };
}

async function fixBookIndexes() {
  console.log('\n=== Book landing pages (topics + intro) ===');
  const bookDirs = fs
    .readdirSync(path.join(OUT, 'hadith'), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  for (const slug of bookDirs) {
    const idxPath = path.join(OUT, 'hadith', slug, 'index.json');
    if (!fs.existsSync(idxPath)) continue;
    const idx = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
    const { html, status } = await get(`${BASE}/${slug}`);
    if (status !== 200) {
      console.log(`  ${slug}: HTTP ${status} — kept existing index`);
      await sleep(DELAY_MS);
      continue;
    }
    const parsed = parseBookIndex(html, slug);
    writeJson(idxPath, {
      ...idx,
      heading: parsed.heading,
      headingAr: parsed.headingAr,
      topicsHeading: parsed.topicsHeading,
      introHtml: parsed.introHtml,
      introBlocks: parsed.introBlocks,
      topics: parsed.topics,
      chapterCount: parsed.topics.length || idx.chapterCount,
      chapters: parsed.topics.length ? parsed.topics.map((t) => t.url) : idx.chapters,
    });
    console.log(`  ${slug}: ${parsed.topics.length} topics, intro ${parsed.introBlocks.length} blocks`);
    await sleep(DELAY_MS);
  }
}

// ------------------------------------------------- 5. retry empty / errored

function parseStandardChapter(html, bookSlug, chapterNum) {
  const pageTitleM = html.match(/<title>([^<]*)<\/title>/i);
  const chapterTitles = [];
  const ctRe = /class="chapter_title[^"]*"[^>]*>([\s\S]*?)<\/div>/gi;
  let ct;
  while ((ct = ctRe.exec(html)) !== null) {
    const t = stripTags(ct[1]);
    if (t) chapterTitles.push(t);
  }
  const topicM = html.match(/<div class="ttitle"[^>]*><h2>([\s\S]*?)<\/h2>/i);
  const topicArM = html.match(/<div class="ttitle_ar"[^>]*><h2>([\s\S]*?)<\/h2>/i);

  const hadiths = [];
  const parts = html.split(/class="hadith_item container/);
  for (let i = 1; i < parts.length; i++) {
    const block = parts[i];
    const numM = block.match(/container_(\d+)/);
    const idM = block.match(/data-item-id="(\d+)"/);
    const titleM = block.match(/class="h_name"[^>]*>([\s\S]*?)<\/span>/);
    const englishM = block.match(/class="en"[^>]*>([\s\S]*?)<\/div>/);
    const arabicM = block.match(/class="ar"[^>]*>([\s\S]*?)<\/div>/);
    const gradeM = block.match(/class="grade"[^>]*>([\s\S]*?)<\/div>/);
    const refM = block.match(/class="ref row"[^>]*>([\s\S]*?)<\/div>\s*<div class="frm_placeholder"/);
    hadiths.push({
      number: numM ? Number(numM[1]) : i,
      id: idM ? Number(idM[1]) : null,
      title: titleM ? stripTags(titleM[1]) : '',
      english: englishM ? stripTags(englishM[1]) : '',
      arabic: arabicM ? stripTags(arabicM[1]) : '',
      grade: gradeM ? stripTags(gradeM[1]) : '',
      reference: refM ? stripTags(refM[1]) : '',
    });
  }

  return {
    bookSlug,
    chapterNum,
    title: pageTitleM ? decodeHtml(pageTitleM[1]).trim() : '',
    topic: topicM ? stripTags(topicM[1]) : '',
    topicAr: topicArM ? stripTags(topicArM[1]) : '',
    chapterTitles,
    hadithCount: hadiths.length,
    hadiths,
  };
}

/** True when the server rendered the page but the hadith container is empty. */
function isEmptyUpstream(html) {
  return /<div class="hadith_container[^"]*">\s*<\/div>/i.test(html);
}

async function retryMissing() {
  console.log('\n=== Retrying empty / errored chapters ===');
  const bookDirs = fs
    .readdirSync(path.join(OUT, 'hadith'), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  const unavailable = [];
  let recovered = 0;

  for (const slug of bookDirs) {
    if (slug === 'targhib') continue; // handled by fixTarghib
    const idxPath = path.join(OUT, 'hadith', slug, 'index.json');
    if (!fs.existsSync(idxPath)) continue;
    const idx = JSON.parse(fs.readFileSync(idxPath, 'utf8'));

    const todo = [];
    for (const url of idx.chapters) {
      const chapterNum = Number((url.match(/chapters\/(\d+)/) || [])[1]);
      if (!chapterNum) continue;
      const file = path.join(OUT, 'hadith', slug, 'chapters', `${chapterNum}.json`);
      if (!fs.existsSync(file)) {
        todo.push({ chapterNum, url });
        continue;
      }
      const data = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!data.hadiths || data.hadiths.length === 0) todo.push({ chapterNum, url });
    }
    if (!todo.length) continue;

    console.log(`  ${slug}: retrying ${todo.length} chapter(s)`);
    for (const ch of todo) {
      const { html, status } = await get(`${BASE}${ch.url.startsWith('/') ? '' : '/'}${ch.url}`);
      if (status !== 200) {
        unavailable.push({ book: slug, chapter: ch.chapterNum, reason: `HTTP ${status}` });
        await sleep(DELAY_MS);
        continue;
      }
      const parsed = parseStandardChapter(html, slug, ch.chapterNum);
      if (parsed.hadithCount > 0) {
        writeJson(path.join(OUT, 'hadith', slug, 'chapters', `${ch.chapterNum}.json`), parsed);
        const errFile = path.join(OUT, 'hadith', slug, 'chapters', `${ch.chapterNum}.error.json`);
        if (fs.existsSync(errFile)) fs.unlinkSync(errFile);
        recovered += parsed.hadithCount;
        console.log(`    ${slug}/${ch.chapterNum}: recovered ${parsed.hadithCount} hadith`);
      } else {
        unavailable.push({
          book: slug,
          chapter: ch.chapterNum,
          reason: isEmptyUpstream(html) ? 'empty upstream (hadith_container is blank)' : 'no hadith parsed',
        });
      }
      await sleep(DELAY_MS);
    }
  }

  console.log(`  Recovered ${recovered} hadith. ${unavailable.length} chapter(s) still unavailable.`);
  return { recovered, unavailable };
}

// ------------------------------------------------------------------ summary

function rebuildSummary(extra = {}) {
  const books = fs
    .readdirSync(path.join(OUT, 'hadith'), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  const perBook = [];
  let total = 0;
  for (const slug of books) {
    const idxPath = path.join(OUT, 'hadith', slug, 'index.json');
    if (!fs.existsSync(idxPath)) continue;
    const idx = JSON.parse(fs.readFileSync(idxPath, 'utf8'));
    const chDir = path.join(OUT, 'hadith', slug, 'chapters');
    let count = 0;
    let emptyChapters = 0;
    if (fs.existsSync(chDir)) {
      for (const f of fs.readdirSync(chDir)) {
        if (!/^\d+\.json$/.test(f)) continue;
        const d = JSON.parse(fs.readFileSync(path.join(chDir, f), 'utf8'));
        const n = (d.hadiths || []).length;
        count += n;
        if (n === 0) emptyChapters += 1;
      }
    }
    total += count;
    perBook.push({
      slug,
      name: idx.name,
      nameAr: idx.nameAr,
      expected: idx.count,
      scraped: count,
      chapterCount: idx.chapterCount,
      emptyChapters,
      complete: count >= (idx.count || 0),
    });
  }

  writeJson(path.join(OUT, 'hadith', 'summary.json'), {
    books: perBook.map((b) => b.slug),
    perBook,
    totalHadithScraped: total,
    scrapedAt: new Date().toISOString(),
    ...extra,
  });
  console.log(`\n=== Total hadith now: ${total} ===`);
  for (const b of perBook) {
    const flag = b.complete ? 'ok  ' : 'GAP ';
    console.log(`  ${flag} ${b.slug.padEnd(16)} ${String(b.scraped).padStart(6)} / ${b.expected}`);
  }
  return { total, perBook };
}

// -------------------------------------------------------------------- main

async function main() {
  const args = process.argv.slice(2);
  const all = args.length === 0;
  const want = (flag) => all || args.includes(flag);

  if (want('--facts')) await fixFacts();
  if (want('--akhlaq')) await fixAkhlaq();
  if (want('--books')) await fixBookIndexes();
  if (want('--targhib')) await fixTarghib();

  let retryResult = { unavailable: [] };
  if (want('--retry')) retryResult = await retryMissing();

  rebuildSummary({ unavailable: retryResult.unavailable });
  console.log('\nDone.');
}

main().catch((e) => {
  console.error('Fatal:', e);
  process.exit(1);
});
