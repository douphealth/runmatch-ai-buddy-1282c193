import type { WearTier } from './wear-check';

/** Colours and names for the three wear tiers, shared by the quiz step and the result page. */
export const TIER_STYLE: Record<WearTier, { dot: string; text: string; border: string; bg: string; bar: string; name: string }> = {
  green: { dot: 'bg-emerald-400', text: 'text-emerald-300', border: 'border-emerald-400/40', bg: 'bg-emerald-400/10', bar: 'bg-emerald-400', name: 'Good to go' },
  amber: { dot: 'bg-amber-400', text: 'text-amber-300', border: 'border-amber-400/40', bg: 'bg-amber-400/10', bar: 'bg-amber-400', name: 'Plan a replacement' },
  red: { dot: 'bg-red-400', text: 'text-red-300', border: 'border-red-400/40', bg: 'bg-red-400/10', bar: 'bg-red-400', name: 'Replace now' },
};
