import { languageReady } from './i18n';
import React from 'react';
import { createRoot } from 'react-dom/client';
import AuthGate from './components/AuthGate';
import './styles/style.scss';
// The gallery code, session and list requests already started while the strings load.
void languageReady.finally(() =>
  createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <AuthGate />
    </React.StrictMode>,
  ),
);
