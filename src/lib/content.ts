import { getCollection, type CollectionEntry } from 'astro:content';
import { assertPairedFields, pairByLocale, type LocalePair } from './pairs';

type PlanData = CollectionEntry<'plans'>['data'];

// Everything that is not translated copy. Drift here is invisible in review
// because the two locales are read on separate pages.
const PAIRED_PLAN_FIELDS = ['priceMonthly', 'priceYearly', 'featured', 'order'] as const;
const PAIRED_FAQ_FIELDS = ['order'] as const;

export type PlanPair = LocalePair<PlanData>;

// FAQ answers are markdown bodies, so the pair carries the entries themselves —
// the component renders them through astro:content's render(). Pairing the raw
// data would give us frontmatter and lose the answer.
export interface FaqPair {
  key: string;
  en: CollectionEntry<'faq'>;
  es: CollectionEntry<'faq'>;
}

export async function getPlanPairs(): Promise<PlanPair[]> {
  const pairs = pairByLocale(await getCollection('plans'), 'plans');
  assertPairedFields(pairs, PAIRED_PLAN_FIELDS, 'plans');

  const featured = pairs.filter((pair) => pair.en.featured);
  if (featured.length !== 1) {
    throw new Error(
      `plans: exactly one plan must set featured: true — found ${featured.length} ` +
        `(${featured.map((pair) => pair.key).join(', ') || 'none'}).`,
    );
  }

  return pairs.sort((a, b) => a.en.order - b.en.order);
}

export async function getFaqPairs(): Promise<FaqPair[]> {
  const entries = await getCollection('faq');
  const dataPairs = pairByLocale(entries, 'faq');
  assertPairedFields(dataPairs, PAIRED_FAQ_FIELDS, 'faq');

  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  return dataPairs
    .sort((a, b) => a.en.order - b.en.order)
    .map(({ key }) => ({ key, en: byId.get(key)!, es: byId.get(`${key}.es`)! }));
}
