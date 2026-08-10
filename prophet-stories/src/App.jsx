import { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { Loader } from './components/common.jsx';
import { useScrollReset } from './lib/hooks.js';
import Home from './pages/Home.jsx';

const Story = lazy(() => import('./pages/Story.jsx'));
const Search = lazy(() => import('./pages/Search.jsx'));
const Bookmarks = lazy(() => import('./pages/Bookmarks.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));

export default function App() {
  useScrollReset();

  return (
    <Layout>
      <Suspense fallback={<div className="wrap page"><Loader /></div>}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/prophets/:slug" element={<Story />} />
          <Route path="/search" element={<Search />} />
          <Route path="/bookmarks" element={<Bookmarks />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </Layout>
  );
}
