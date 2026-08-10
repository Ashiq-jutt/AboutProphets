/**
 * Saved passages, kept in localStorage under a key of this app's own, so the
 * hadith site's bookmarks and these never collide.
 */

import { useCallback, useSyncExternalStore } from 'react';

const KEY = 'ps.bookmarks.v1';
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

export const passageKey = (slug, index) => `${slug}#${index}`;

export function useBookmarks() {
  const items = useSyncExternalStore(subscribe, getSnapshot, () => []);

  const toggle = useCallback((entry) => {
    const key = passageKey(entry.slug, entry.index);
    const current = getSnapshot();
    if (current.some((b) => b.key === key)) emit(current.filter((b) => b.key !== key));
    else emit([{ ...entry, key, savedAt: Date.now() }, ...current]);
  }, []);

  const remove = useCallback((key) => emit(getSnapshot().filter((b) => b.key !== key)), []);
  const clear = useCallback(() => emit([]), []);
  const has = useCallback(
    (slug, index) => items.some((b) => b.key === passageKey(slug, index)),
    [items]
  );

  return { items, toggle, remove, clear, has };
}
