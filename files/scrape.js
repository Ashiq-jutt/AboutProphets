#!/usr/bin/env node
/**
 * Scraper for prophetmuhammad.com
 * Saves structured data and images to ./files/
 */
https://www.prophetmuhammad.com/
const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const BASE = 'https://www.prophetmuhammad.com';
const OUT = path.join(__dirname, 'files');
const DELAY_MS = 300;

const HADITH_BOOKS = [
  { slug: 'bukhari', name: 'Sahih Al Bukhari', nameAr: 'صحيح البخاري', count: 7368 },
  { slug: 'muslim', name: 'Sahih Muslim', nameAr: 'صحيح مسلم', count: 7368 },
  { slug: 'abudawud', name: 'Sunan Abi Dawud', nameAr: 'سنن أبي داود', count: 5232 },
  { slug: 'tirmidhi', name: "Jami` at-Tirmidhi", nameAr: 'جامع الترمذي', count: 3975 },
  { slug: 'nasai', name: "Sunan an-Nasa'i", nameAr: 'سنن النسائي', count: 5685 },
  { slug: 'ibnmajah', name: 'Sunan Ibn Majah', nameAr: 'سنن ابن ماجه', count: 4345 },
  { slug: 'mishkat', name: 'Mishkat al-Masabih', nameAr: 'مشكاة المصابيح', count: 4430 },
  { slug: 'ahmad', name: 'Musnad Ahmad', nameAr: 'مسند أحمد', count: 853 },
  { slug: 'bulugh', name: 'Bulugh al-Maram', nameAr: 'بلوغ المرام', count: 378 },
  { slug: 'shamail', name: "Ash-Shama'il Al-Muhammadiyah", nameAr: 'الشمائل المحمدية', count: 400 },
  { slug: 'adab', name: 'Al-Adab Al-Mufrad', nameAr: 'الأدب المفرد', count: 1178 },
  { slug: 'nawawi40', name: '40 Hadith Nawawi', nameAr: 'الأربعون النووية', count: 56 },
  { slug: 'qudsi40', name: '40 Hadith Qudsi', nameAr: 'الحديث القدسي', count: 40 },
  { slug: 'riyadussalihin', name: 'Riyad as-Salihin', nameAr: 'رياض الصالحين', count: 1217 },
  { slug: 'targhib', name: 'Al-Targhib wal-Tarhib', nameAr: 'الترغيب والترهيب', count: 821 },
  { slug: 'malik', name: 'Muwatta Imam Malik', nameAr: 'موطأ الإمام مالك', count: 1987 },
];

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function writeJson(filePath, data) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function writeText(filePath, text) {
  ensureDir(path.dirname(filePath));
  fs.writeFileSync(filePath, text, 'utf8');
}

function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const mod = url.startsWith('https') ? https : http;
    const req = mod.get(url, { headers: { 'User-Agent': 'AboutProphets-Scraper/1.0' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        const next = res.headers.location.startsWith('http')
          ? res.headers.location
          : new URL(res.headers.location, url).href;
        fetchUrl(next).then(resolve).catch(reject);
        return;
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ body: Buffer.concat(chunks), status: res.statusCode, headers: res.headers }));
    });
    req.on('error', reject);
    req.setTimeout(60000, () => req.destroy(new Error(`Timeout: ${url}`)));
  });
}

async function fetchText(url) {
  const { body, status } = await fetchUrl(url);
  if (status !== 200) throw new Error(`HTTP ${status} for ${url}`);
  return body.toString('utf8');
}

async function downloadFile(url, destPath) {
  ensureDir(path.dirname(destPath));
  if (fs.existsSync(destPath) && fs.statSync(destPath).size > 0) return destPath;
  const fullUrl = url.startsWith('http') ? url : `${BASE}${url.startsWith('/') ? '' : '/'}${url}`;
  const { body, status } = await fetchUrl(fullUrl);
  if (status !== 200) throw new Error(`HTTP ${status} downloading ${fullUrl}`);
  fs.writeFileSync(destPath, body);
  return destPath;
}

function decodeHtml(str) {
  return str
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&rsquo;/g, "'")
    .replace(/&lsquo;/g, "'")
    .replace(/&ldquo;/g, '"')
    .replace(/&rdquo;/g, '"')
    .replace(/&mdash;/g, '—')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function stripTags(html) {
  return decodeHtml(html.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
}

function extractAll(html, regex) {
  const results = [];
  let m;
  const r = new RegExp(regex.source, regex.flags.includes('g') ? regex.flags : regex.flags + 'g');
  while ((m = r.exec(html)) !== null) results.push(m[1] ?? m[0]);
  return results;
}

function extractTitle(html) {
  const m = html.match(/<title>([^<]+)<\/title>/i);
  return m ? decodeHtml(m[1].trim()) : '';
}

function extractLinks(html, pattern) {
  const links = new Set();
  const re = new RegExp(`href="(${pattern})"`, 'gi');
  let m;
  while ((m = re.exec(html)) !== null) links.add(m[1]);
  return [...links];
}

function extractImages(html) {
  const imgs = new Set();
  const re = /(?:src|href)="([^"]+\.(?:jpg|jpeg|png|gif|webp|svg|ico)(?:\?[^"]*)?)"/gi;
  let m;
  while ((m = re.exec(html)) !== null) imgs.add(m[1]);
  return [...imgs];
}

function imageLocalPath(url) {
  const u = url.replace(/^https?:\/\/www\.prophetmuhammad\.com/i, '').split('?')[0];
  const clean = u.replace(/^\/+/, '').replace(/\/+/g, '/');
  return path.join(OUT, 'images', clean);
}

async function downloadImagesFromHtml(html, label) {
  const urls = extractImages(html);
  const saved = [];
  for (const url of urls) {
    if (url.startsWith('data:')) continue;
    try {
      const dest = imageLocalPath(url);
      await downloadFile(url, dest);
      saved.push({ url, localPath: path.relative(OUT, dest) });
    } catch (e) {
      console.warn(`  [img skip] ${url}: ${e.message}`);
    }
    await sleep(100);
  }
  return saved;
}

function parseHomeQuickFacts(html) {
  const facts = [];
  const seen = new Set();
  const re = /\['((?:\\'|[^'\\])*?)'\s*,\s*'((?:\\'|[^'\\])*?)'\]/g;
  const section = html.includes('var itemsF = ')
    ? html.slice(html.indexOf('Quick Facts about'), html.indexOf('</script>', html.indexOf('var itemsF = ')))
    : html;
  let m;
  while ((m = re.exec(section)) !== null) {
    const fact = decodeHtml(m[1].replace(/\\'/g, "'"));
    const reference = m[2].trim();
    const key = fact + reference;
    if (!seen.has(key)) {
      seen.add(key);
      facts.push({ fact, reference });
    }
  }
  return facts;
}

function parseHomeAkhlaq(html) {
  const items = [];
  const re = /class="heading"><a href="(\/prophet-muhammad-akhlaq\/[^"]+)">([^<]+)<\/a>/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    items.push({ url: m[1], title: decodeHtml(m[2]) });
  }
  return items;
}

function parseHomeBooks(html) {
  const books = [];
  const re = /<a class="book-a"[^>]*href="\/([^"]+)"[^>]*>[\s\S]*?<h2 class="title">([^<]+)<\/h2><div class="book_no">([^<]+)<\/div>[\s\S]*?<h2 class="title(?:_ar)?">([^<]+)<\/h2>/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    books.push({ slug: m[1], name: decodeHtml(m[2]), count: decodeHtml(m[3]), nameAr: decodeHtml(m[4]) });
  }
  return books;
}

function parseHomeIntro(html) {
  const paras = extractAll(html, /<p class="home_p[^"]*">([\s\S]*?)<\/p>/g);
  return paras.map((p) => stripTags(p));
}

function parseFactsPage(html) {
  const facts = [];
  const blocks = html.split('class="fact-outer"').slice(1);
  for (const block of blocks) {
    const factM = block.match(/class="fact"><p>([\s\S]*?)<\/p>/);
    const refM = block.match(/class="fact-ref"[^>]*>([\s\S]*?)<\/div>/);
    if (factM) {
      facts.push({
        fact: stripTags(factM[1]),
        reference: refM ? stripTags(refM[1]) : '',
      });
    }
  }
  return facts;
}

function parseAkhlaqIndex(html) {
  const articles = [];
  const re = /href="(\/prophet-muhammad-akhlaq\/[^"]+)"[^>]*>([^<]+)<\/a>/g;
  let m;
  const seen = new Set();
  while ((m = re.exec(html)) !== null) {
    if (m[1] === '/prophet-muhammad-akhlaq') continue;
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    articles.push({ url: m[1], title: decodeHtml(m[2]) });
  }
  return articles;
}

function parseAkhlaqArticle(html, url) {
  const title = extractTitle(html);
  const excerptMatch = html.match(/class="post-excerpt">([\s\S]*?)<\/div>\s*<\/div>\s*<picture/);
  const excerptHtml = excerptMatch ? excerptMatch[1] : '';
  const paragraphs = extractAll(excerptHtml, /<p[^>]*>([\s\S]*?)<\/p>/g).map(stripTags).filter(Boolean);
  const imgs = extractImages(html);
  return { url, title, paragraphs, text: paragraphs.join('\n\n'), images: imgs };
}

function parseReminders(html) {
  const imgs = extractImages(html).filter((u) => u.includes('/reminders/'));
  return [...new Set(imgs)];
}

function parseHadithChapters(html, bookSlug) {
  return extractLinks(html, `${bookSlug}/chapters/\\d+`).map((l) => ({
    url: l.startsWith('/') ? l : `/${l}`,
    chapterNum: Number(l.match(/chapters\/(\d+)/)[1]),
  }));
}

function parseHadithChapter(html, bookSlug, chapterNum) {
  const title = extractTitle(html);
  const chapterTitles = extractAll(html, /class="chapter_title[^"]*"[^>]*>([\s\S]*?)<\/div>/g).map(stripTags);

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

  return { bookSlug, chapterNum, title, chapterTitles, hadithCount: hadiths.length, hadiths };
}

function parseGenericPage(html, url) {
  const title = extractTitle(html);
  const contentMatch = html.match(/<div class="content">([\s\S]*?)<div class="footer_container"/);
  const contentHtml = contentMatch ? contentMatch[1] : html;
  const paragraphs = extractAll(contentHtml, /<p[^>]*>([\s\S]*?)<\/p>/g).map(stripTags).filter(Boolean);
  return { url, title, paragraphs, text: paragraphs.join('\n\n') };
}

async function scrapeHomepage() {
  console.log('\n=== Homepage ===');
  const html = await fetchText(BASE + '/');
  await downloadImagesFromHtml(html, 'homepage');

  const data = {
    source: BASE,
    scrapedAt: new Date().toISOString(),
    title: extractTitle(html),
    intro: parseHomeIntro(html),
    quickFacts: parseHomeQuickFacts(html),
    featuredAkhlaq: parseHomeAkhlaq(html),
    hadithBooks: parseHomeBooks(html),
    reminderImages: extractImages(html).filter((u) => u.includes('/reminders/')),
  };

  writeJson(path.join(OUT, 'homepage', 'data.json'), data);
  writeText(
    path.join(OUT, 'homepage', 'content.md'),
    `# ${data.title}\n\nSource: ${BASE}\n\n## Introduction\n\n${data.intro.join('\n\n')}\n\n## Quick Facts (${data.quickFacts.length})\n\n${data.quickFacts.map((f) => `- ${f.fact} — *${f.reference}*`).join('\n')}\n\n## Hadith Books\n\n${data.hadithBooks.map((b) => `- **${b.name}** (${b.nameAr}) — ${b.count}`).join('\n')}\n`
  );
  console.log(`  Saved homepage: ${data.quickFacts.length} quick facts, ${data.hadithBooks.length} books`);
  return html;
}

async function scrapeFacts() {
  console.log('\n=== Quick Facts ===');
  const html = await fetchText(BASE + '/facts');
  const facts = parseFactsPage(html);
  writeJson(path.join(OUT, 'facts', 'facts.json'), { count: facts.length, facts });
  writeText(
    path.join(OUT, 'facts', 'facts.md'),
    `# Quick Facts about Prophet Muhammad ﷺ\n\nTotal: ${facts.length}\n\n${facts.map((f, i) => `${i + 1}. ${f.fact}\n   — *${f.reference}*`).join('\n\n')}\n`
  );
  console.log(`  Saved ${facts.length} facts`);
}

async function scrapeAkhlaq() {
  console.log('\n=== Akhlaq Articles ===');
  const indexHtml = await fetchText(BASE + '/prophet-muhammad-akhlaq');
  const articles = parseAkhlaqIndex(indexHtml);
  writeJson(path.join(OUT, 'akhlaq', 'index.json'), { count: articles.length, articles });

  const results = [];
  for (let i = 0; i < articles.length; i++) {
    const art = articles[i];
    const slug = art.url.split('/').pop();
    process.stdout.write(`\r  [${i + 1}/${articles.length}] ${slug.slice(0, 50)}...`);
    try {
      const html = await fetchText(BASE + art.url);
      const parsed = parseAkhlaqArticle(html, art.url);
      writeJson(path.join(OUT, 'akhlaq', 'articles', `${slug}.json`), parsed);
      writeText(path.join(OUT, 'akhlaq', 'articles', `${slug}.md`), `# ${parsed.title}\n\n${parsed.text}\n`);
      for (const img of parsed.images) {
        try {
          await downloadFile(img, imageLocalPath(img));
        } catch (_) {}
      }
      results.push({ ...art, ...parsed, status: 'ok' });
    } catch (e) {
      results.push({ ...art, status: 'error', error: e.message });
    }
    await sleep(DELAY_MS);
  }
  console.log(`\n  Saved ${results.filter((r) => r.status === 'ok').length}/${articles.length} articles`);
}

async function scrapeReminders() {
  console.log('\n=== Reminders ===');
  const html = await fetchText(BASE + '/reminders');
  const images = parseReminders(html);
  const saved = [];
  for (let i = 0; i < images.length; i++) {
    const img = images[i];
    process.stdout.write(`\r  [${i + 1}/${images.length}] downloading...`);
    try {
      const dest = imageLocalPath(img);
      await downloadFile(img, dest);
      saved.push({ url: img, localPath: path.relative(OUT, dest), filename: path.basename(dest) });
    } catch (e) {
      saved.push({ url: img, error: e.message });
    }
    await sleep(100);
  }
  writeJson(path.join(OUT, 'reminders', 'reminders.json'), { count: saved.length, images: saved });
  console.log(`\n  Saved ${saved.filter((s) => s.localPath).length} reminder images`);
}

async function scrapeHadithBook(book) {
  console.log(`\n=== Hadith: ${book.name} ===`);
  const indexHtml = await fetchText(`${BASE}/${book.slug}`);
  const chapters = parseHadithChapters(indexHtml, book.slug);
  writeJson(path.join(OUT, 'hadith', book.slug, 'index.json'), {
    ...book,
    chapterCount: chapters.length,
    chapters: chapters.map((c) => c.url),
  });

  let totalHadith = 0;
  for (let i = 0; i < chapters.length; i++) {
    const ch = chapters[i];
    process.stdout.write(`\r  Chapter ${i + 1}/${chapters.length} (hadith so far: ${totalHadith})...`);
    try {
      const html = await fetchText(`${BASE}${ch.url}`);
      const parsed = parseHadithChapter(html, book.slug, ch.chapterNum);
      totalHadith += parsed.hadithCount;
      writeJson(path.join(OUT, 'hadith', book.slug, 'chapters', `${ch.chapterNum}.json`), parsed);
    } catch (e) {
      writeJson(path.join(OUT, 'hadith', book.slug, 'chapters', `${ch.chapterNum}.error.json`), {
        chapter: ch,
        error: e.message,
      });
    }
    await sleep(DELAY_MS);
  }
  console.log(`\n  Saved ${chapters.length} chapters, ${totalHadith} hadith`);
  return totalHadith;
}

async function scrapeStaticPages() {
  console.log('\n=== Static Pages ===');
  const pages = ['/site/privacy', '/site/terms', '/sadaqah', '/volunteer'];
  for (const p of pages) {
    try {
      const html = await fetchText(BASE + p);
      const parsed = parseGenericPage(html, p);
      const name = p.replace(/\//g, '_').replace(/^_/, '');
      writeJson(path.join(OUT, 'pages', `${name}.json`), parsed);
      writeText(path.join(OUT, 'pages', `${name}.md`), `# ${parsed.title}\n\n${parsed.text}\n`);
      console.log(`  Saved ${p}`);
    } catch (e) {
      console.warn(`  Failed ${p}: ${e.message}`);
    }
    await sleep(DELAY_MS);
  }
}

async function scrapeSiteAssets() {
  console.log('\n=== Site Assets (logos, book icons) ===');
  const assets = [
    '/assets/images/logo_pc.svg',
    '/assets/images/logo_sm.svg',
    '/assets/images/ms-icon-70.png',
    '/assets/images/contribute.png',
    '/assets/images/phool.png',
    '/assets/images/phool-white.svg',
    '/assets/images/bukhari.svg',
    '/assets/images/muslim.svg',
    '/assets/images/abudawud.svg',
    '/assets/images/tirmidhi.svg',
    '/assets/images/nasai.svg',
    '/assets/images/ibnmajah.svg',
    '/assets/images/mishkat.svg',
    '/assets/images/ahmad.svg',
    '/assets/images/bulugh.svg',
    '/assets/images/shamail.svg',
    '/assets/images/adab.svg',
    '/assets/images/nawawi40.svg',
    '/assets/images/hadith_qudsi.svg',
    '/assets/images/riyad_as_saliheen.svg',
    '/assets/images/targhib.svg',
    '/assets/images/malik.svg',
    '/assets/images/woa-app.svg',
    '/assets/images/home_arrow_fact_l.png',
    '/assets/images/home_arrow_fact_r.png',
    '/assets/images/home_arrow_fact_lm.png',
    '/assets/images/home_arrow_fact_rm.png',
    '/assets/images/tree_s.png',
    '/assets/images/tree_l.png',
    '/assets/images/tree_s.svg',
    '/assets/images/tree_l.svg',
    '/assets/images/separator.png',
    '/assets/images/vert_sept.png',
  ];
  for (const a of assets) {
    try {
      await downloadFile(a, imageLocalPath(a));
    } catch (e) {
      console.warn(`  skip ${a}: ${e.message}`);
    }
  }
  console.log(`  Downloaded ${assets.length} asset files (where available)`);
}

async function main() {
  const args = process.argv.slice(2);
  const skipHadith = args.includes('--skip-hadith');
  const onlyHadith = args.includes('--only-hadith');
  const bookFilter = args.find((a) => a.startsWith('--book='))?.split('=')[1];

  ensureDir(OUT);
  writeJson(path.join(OUT, 'meta.json'), {
    source: BASE,
    scrapedAt: new Date().toISOString(),
    description: 'Data scraped from prophetmuhammad.com',
  });

  if (!onlyHadith) {
    await scrapeSiteAssets();
    await scrapeHomepage();
    await scrapeFacts();
    await scrapeReminders();
    await scrapeAkhlaq();
    await scrapeStaticPages();
  }

  if (!skipHadith) {
    const books = bookFilter ? HADITH_BOOKS.filter((b) => b.slug === bookFilter) : HADITH_BOOKS;
    let grandTotal = 0;
    for (const book of books) {
      grandTotal += await scrapeHadithBook(book);
    }
    writeJson(path.join(OUT, 'hadith', 'summary.json'), {
      books: books.map((b) => b.slug),
      totalHadithScraped: grandTotal,
      scrapedAt: new Date().toISOString(),
    });
    console.log(`\n=== Total hadith scraped: ${grandTotal} ===`);
  }

  console.log('\nDone! All data saved to:', OUT);
}

main().catch((e) => {
  console.error('Fatal:', e);
  process.exit(1);
});
