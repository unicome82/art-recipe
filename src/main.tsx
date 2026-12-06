import { languageReady } from './i18n';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { applyFreePlan } from './utils/plans';
import { supabase } from './utils/supabase';
import AuthGate from './components/AuthGate';
import './styles/style.scss';
// Load the DB limits alongside localization while the gallery starts up.
const quotaReady = Promise.resolve(
  supabase
    ?.from('free_plan_limits')
    .select('prompt_limit, storage_bytes')
    .abortSignal(AbortSignal.timeout(2000))
    .single(),
).then((result) => applyFreePlan(result?.data));
void Promise.allSettled([languageReady, quotaReady]).then(() =>
  createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <AuthGate />
    </React.StrictMode>,
  ),
);
