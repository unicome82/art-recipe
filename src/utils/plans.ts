import { freePlanConfig } from '../../config/free-plan.ts';

const megabyte = 1024 * 1024;

export const freePlan = {
  storageBytes: freePlanConfig.storageMiB * megabyte,
  prompts: freePlanConfig.prompts,
};

export function applyFreePlan(row: unknown) {
  if (!row || typeof row !== 'object' || !('prompt_limit' in row) || !('storage_bytes' in row))
    return;
  const { prompt_limit: prompts, storage_bytes: storageBytes } = row;
  if (
    typeof prompts === 'number' &&
    Number.isInteger(prompts) &&
    prompts > 0 &&
    prompts <= 32767 &&
    typeof storageBytes === 'number' &&
    Number.isSafeInteger(storageBytes) &&
    storageBytes >= megabyte
  ) {
    Object.assign(freePlan, { prompts, storageBytes });
  }
}

// Storage sizes as people read them, e.g. 12.3 MB or 2 GB.
export function formatBytes(bytes: number, locale?: string) {
  const [value, unit] =
    bytes >= 1024 * megabyte ? [bytes / (1024 * megabyte), 'GB'] : [bytes / megabyte, 'MB'];
  const digits = value < 10 && !Number.isInteger(value) ? 1 : 0;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value)} ${unit}`;
}

export type PlanId = 'free' | 'pro' | 'studio';
type Limit = number | 'Unlimited';

export interface Plan {
  id: PlanId;
  name: string;
  // Planned monthly price in US dollars; paid plans are not on sale yet.
  monthlyPrice: number;
  // Image storage in bytes.
  storage: number;
  prompts: Limit;
  sharing: string;
  quality: string;
  customCategories: boolean;
}

// Paid plans follow the pricing draft in MY-STUDIO.md and are shown before checkout exists.
export const plans: Plan[] = [
  {
    id: 'free',
    name: 'Free',
    monthlyPrice: 0,
    get storage() {
      return freePlan.storageBytes;
    },
    get prompts() {
      return freePlan.prompts;
    },
    sharing: 'Private',
    quality: 'Compressed',
    customCategories: false,
  },
  {
    id: 'pro',
    name: 'Pro',
    monthlyPrice: 5,
    storage: 2 * 1024 * megabyte,
    prompts: 'Unlimited',
    sharing: 'Link sharing',
    quality: 'Original',
    customCategories: true,
  },
  {
    id: 'studio',
    name: 'Studio',
    monthlyPrice: 12,
    storage: 10 * 1024 * megabyte,
    prompts: 'Unlimited',
    sharing: 'Public profile and custom address',
    quality: 'Original and bulk download',
    customCategories: true,
  },
];
