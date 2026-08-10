/**
 * site.json holds the book list, totals and build stamp. Every page needs some
 * of it (the nav needs the book list on first paint), so it is fetched once
 * here and shared.
 */

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getSite } from './data.js';

const SiteContext = createContext({ site: null, loading: true, error: null });

export function SiteProvider({ children }) {
  const [state, setState] = useState({ site: null, loading: true, error: null });

  useEffect(() => {
    let alive = true;
    getSite()
      .then((site) => alive && setState({ site, loading: false, error: null }))
      .catch((error) => alive && setState({ site: null, loading: false, error }));
    return () => {
      alive = false;
    };
  }, []);

  const value = useMemo(
    () => ({
      ...state,
      books: state.site?.books ?? [],
      totals: state.site?.totals ?? {},
      bookBySlug: (slug) => state.site?.books.find((b) => b.slug === slug) ?? null,
    }),
    [state]
  );

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export const useSite = () => useContext(SiteContext);
