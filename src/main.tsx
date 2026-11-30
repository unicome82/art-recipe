import './i18n';
import React from 'react';
import { createRoot } from 'react-dom/client';
import AuthGate from './components/AuthGate';
import './styles/style.scss';
createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthGate />
  </React.StrictMode>,
);
