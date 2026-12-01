// Free limits must match the quota slots in the latest Supabase limit migration.
export const freePlan = {
  images: 100,
  prompts: 20,
} as const;

export type PlanId = 'free' | 'pro' | 'studio';
type Limit = number | 'Unlimited' | 'Storage-based';

export interface Plan {
  id: PlanId;
  name: string;
  // Planned monthly price in US dollars; paid plans are not on sale yet.
  monthlyPrice: number;
  images: Limit;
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
    images: freePlan.images,
    prompts: freePlan.prompts,
    sharing: 'Private',
    quality: 'Compressed',
    customCategories: false,
  },
  {
    id: 'pro',
    name: 'Pro',
    monthlyPrice: 5,
    images: 2000,
    prompts: 'Unlimited',
    sharing: 'Link sharing',
    quality: 'Original',
    customCategories: true,
  },
  {
    id: 'studio',
    name: 'Studio',
    monthlyPrice: 12,
    images: 'Storage-based',
    prompts: 'Unlimited',
    sharing: 'Public profile and custom address',
    quality: 'Original and bulk download',
    customCategories: true,
  },
];
