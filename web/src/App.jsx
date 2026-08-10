import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import { Loader } from './components/common.jsx';
import { useI18n } from './i18n/index.jsx';
import { useScrollReset } from './lib/hooks.js';
import Home from './pages/Home.jsx';

// Everything past the homepage is split out — the chapter reader and search
// page in particular are never needed on first paint.
const Book = lazy(() => import('./pages/Book.jsx'));
const Chapter = lazy(() => import('./pages/Chapter.jsx'));
const Search = lazy(() => import('./pages/Search.jsx'));
const Bookmarks = lazy(() => import('./pages/Bookmarks.jsx'));
const AkhlaqIndex = lazy(() => import('./pages/AkhlaqIndex.jsx'));
const AkhlaqArticle = lazy(() => import('./pages/AkhlaqArticle.jsx'));
const Reminders = lazy(() => import('./pages/Reminders.jsx'));
const Facts = lazy(() => import('./pages/Facts.jsx'));
const StaticPage = lazy(() => import('./pages/StaticPage.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

export default function App() {
  const { t } = useI18n();
  useScrollReset();

  return (
    <>
      <a className="skip-link" href="#main">{t('common.skipToContent')}</a>
      <Header />
      <main id="main">
        <Suspense fallback={<div className="wrap page"><Loader /></div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/hadith-search" element={<Search />} />
            <Route path="/bookmarks" element={<Bookmarks />} />
            <Route path="/prophet-muhammad-akhlaq" element={<AkhlaqIndex />} />
            <Route path="/prophet-muhammad-akhlaq/:slug" element={<AkhlaqArticle />} />
            <Route path="/reminders" element={<Reminders />} />
            <Route path="/facts" element={<Facts />} />
            <Route path="/sadaqah" element={<StaticPage name="sadaqah" />} />
            <Route path="/volunteer" element={<StaticPage name="volunteer" />} />
            <Route path="/site/privacy" element={<StaticPage name="site_privacy" />} />
            <Route path="/site/terms" element={<StaticPage name="site_terms" />} />
            {/* hadith collections keep the source site's URLs: /bukhari, /bukhari/chapters/3 */}
            <Route path="/:book" element={<Book />} />
            <Route path="/:book/chapters/:num" element={<Chapter />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
