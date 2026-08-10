import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { I18nProvider } from './i18n/index.jsx';
import { SiteProvider } from './lib/site.jsx';
import './styles/global.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <I18nProvider>
        <SiteProvider>
          <App />
        </SiteProvider>
      </I18nProvider>
    </BrowserRouter>
  </React.StrictMode>
);
