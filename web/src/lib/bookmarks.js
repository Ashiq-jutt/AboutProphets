/**
 * Saved hadith, kept in localStorage.
 *
 * The original site puts bookmarks behind a login; this build keeps them on the
 * device so the feature works with no account and no backend. Components
 * subscribe through useBookmarks() and every tab stays in sync via the
 * `storage` event.
 */

import { useCallback, useSyncExternalStore } from 'react';

const KEY = 'pm.bookmarks.v1';
const listeners = new Set();
let snapshot = null;

function load() {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getSnapshot() {
  if (snapshot === null) snapshot = load();
  return snapshot;
}

function emit(next) {
  snapshot = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* quota or private mode — keep the in-memory copy */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener) {
  listeners.add(listener);
  const onStorage = (e) => {
    if (e.key === KEY) {
      snapshot = load();
      listeners.forEach((l) => l());
    }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export const bookmarkKey = (book, chapter, n) => `${book}:${chapter}:${n}`;

export function useBookmarks() {
  const items = useSyncExternalStore(subscribe, getSnapshot, () => []);

  const add = useCallback((entry) => {
    const key = bookmarkKey(entry.book, entry.chapter, entry.n);
    const current = getSnapshot();
    if (current.some((b) => b.key === key)) return;
    emit([{ ...entry, key, savedAt: Date.now() }, ...current]);
  }, []);

  const remove = useCallback((key) => {
    emit(getSnapshot().filter((b) => b.key !== key));
  }, []);

  const toggle = useCallback(
    (entry) => {
      const key = bookmarkKey(entry.book, entry.chapter, entry.n);
      const current = getSnapshot();
      if (current.some((b) => b.key === key)) emit(current.filter((b) => b.key !== key));
      else emit([{ ...entry, key, savedAt: Date.now() }, ...current]);
    },
    []
  );

  const clear = useCallback(() => emit([]), []);

  const has = useCallback((book, chapter, n) => items.some((b) => b.key === bookmarkKey(book, chapter, n)), [items]);

  return { items, add, remove, toggle, clear, has };
}
