/**
 * Hadith search, off the main thread.
 *
 * Search shards are plain arrays of [chapterNum, hadithNumber, text, reference]
 * and are fetched per book, so a search of one collection never downloads the
 * other fifteen. Shards are split by script: an Arabic query only ever pulls
 * search-ar.json, a latin query only search-en.json.
 *
 * Results stream back per book as each shard lands, so the first collection's
 * matches render while the rest are still downloading.
 */

const shards = new Map(); // `${book}:${script}` -> rows

const ARABIC = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿]/;

/** Tashkeel, tatweel and the alef/ya/ta-marbuta variants people skip when typing. */
function normalizeArabic(s) {
  return s
    .replace(/[ً-ٰٟۖ-ۭ]/g, '') // harakat
    .replace(/ـ/g, '') // tatweel
    .replace(/[آأإٱ]/g, 'ا') // آ أ إ ٱ -> ا
    .replace(/ى/g, 'ي') // ى -> ي
    .replace(/ة/g, 'ه') // ة -> ه
    .replace(/[ک]/g, 'ك') // ک -> ك
    .replace(/[ی]/g, 'ي') // ی -> ي
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeLatin(s) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’'`]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

const scriptOf = (q) => (ARABIC.test(q) ? 'ar' : 'en');
const normalize = (s, script) => (script === 'ar' ? normalizeArabic(s) : normalizeLatin(s));

async function loadShard(book, script) {
  const key = `${book}:${script}`;
  if (shards.has(key)) return shards.get(key);
  const res = await fetch(`/data/hadith/${book}/search-${script}.json`);
  if (!res.ok) {
    shards.set(key, []);
    return [];
  }
  const rows = await res.json();
  // pre-normalise once; every subsequent query reuses it
  const prepared = rows.map(([ch, n, text, ref]) => [ch, n, text, ref, normalize(text, script)]);
  shards.set(key, prepared);
  return prepared;
}

/** A short window of text around the first match, for the result card. */
function snippet(text, normText, terms, width = 260) {
  let at = -1;
  for (const term of terms) {
    const i = normText.indexOf(term);
    if (i !== -1 && (at === -1 || i < at)) at = i;
  }
  if (at === -1) return text.slice(0, width);
  // normalised and raw indexes drift apart; approximate is good enough here
  const ratio = text.length / Math.max(normText.length, 1);
  const approx = Math.floor(at * ratio);
  const start = Math.max(0, approx - Math.floor(width / 3));
  const end = Math.min(text.length, start + width);
  return (start > 0 ? '…' : '') + text.slice(start, end).trim() + (end < text.length ? '…' : '');
}

self.onmessage = async (e) => {
  const { type, query, books, requestId, limit = 500 } = e.data || {};
  if (type !== 'search') return;

  const script = scriptOf(query);
  const norm = normalize(query, script);
  const terms = norm.split(' ').filter((t) => t.length > 0);

  if (!norm || norm.length < 2) {
    self.postMessage({ type: 'done', requestId, total: 0 });
    return;
  }

  let total = 0;

  for (let i = 0; i < books.length; i++) {
    const book = books[i];
    let rows;
    try {
      rows = await loadShard(book, script);
    } catch {
      rows = [];
    }

    const hits = [];
    for (const [ch, n, text, ref, normText] of rows) {
      // every term must appear — cheap AND matching, no ranking library needed
      let ok = true;
      for (const term of terms) {
        if (!normText.includes(term)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      hits.push({ book, chapter: ch, n, ref, snippet: snippet(text, normText, terms), script });
      if (total + hits.length >= limit) break;
    }

    total += hits.length;
    self.postMessage({
      type: 'partial',
      requestId,
      book,
      hits,
      done: i + 1,
      totalBooks: books.length,
      total,
    });

    if (total >= limit) break;
  }

  self.postMessage({ type: 'done', requestId, total, script });
};
