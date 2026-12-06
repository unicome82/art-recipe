import { spawnSync } from 'node:child_process';
import { freePlanConfig } from '../config/free-plan.ts';

const { prompts, storageMiB } = freePlanConfig;
const storageBytes = storageMiB * 1024 * 1024;

if (
  !Number.isInteger(prompts) ||
  prompts < 1 ||
  prompts > 32767 ||
  !Number.isInteger(storageMiB) ||
  storageMiB < 1 ||
  !Number.isSafeInteger(storageBytes)
) {
  throw new Error('Invalid Free plan configuration.');
}

const command = process.argv[2];
if (command === 'sync') {
  const url = process.env.QUOTA_DATABASE_URL;
  if (!url) throw new Error('Missing QUOTA_DATABASE_URL.');
  const result = spawnSync(
    'psql',
    ['-X', '--no-password', '--set=ON_ERROR_STOP=1', '-qAt', '--dbname', url],
    {
      encoding: 'utf8',
      env: { ...process.env, PGCONNECT_TIMEOUT: '10', PGSSLMODE: 'require' },
      input: `update public.free_plan_limits set prompt_limit = ${prompts}, storage_bytes = ${storageBytes} where singleton returning prompt_limit, storage_bytes;\n`,
    },
  );
  if (result.status !== 0 || result.stdout.trim() !== `${prompts}|${storageBytes}`) {
    throw new Error('Supabase quota sync failed. Verify the connection and quota writer role.');
  }
} else if (command === 'verify') {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Missing Supabase production build environment variables.');
  const endpoint = new URL('/rest/v1/free_plan_limits?select=prompt_limit,storage_bytes', url);
  const response = await fetch(endpoint, {
    headers: { apikey: key },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok)
    throw new Error(`Supabase quota verification failed (HTTP ${response.status}).`);
  const [row, ...extra] = await response.json();
  if (extra.length || row?.prompt_limit !== prompts || row?.storage_bytes !== storageBytes) {
    throw new Error('Supabase quotas do not match the release configuration.');
  }
} else {
  throw new Error('Use sync or verify.');
}
console.log(`Free plan verified: ${prompts} prompts and ${storageMiB} MiB.`);
