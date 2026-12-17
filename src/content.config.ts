import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

// The default generateId slugifies the file path, turning `pro.es` into
// `proes` (dots are stripped). The pairing logic detects Spanish files by a
// `.es` suffix on the id, so a mangled id would hide the Spanish file. We
// derive ids from filenames to preserve the suffix.
const fromFilename = ({ entry }: { entry: string }) => entry.replace(/\.md$/, '');

const plans = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/plans', generateId: fromFilename }),
  schema: z.object({
    key: z.string(),
    name: z.string(),
    tagline: z.string(),
    priceMonthly: z.number().int().nonnegative(),
    priceYearly: z.number().int().nonnegative(),
    featured: z.boolean().default(false),
    ctaLabel: z.string(),
    ctaUrl: z.union([z.literal(''), z.url()]).default(''),
    includes: z.array(z.string()).nonempty(),
    order: z.number().int(),
  }),
});

const faq = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/faq', generateId: fromFilename }),
  schema: z.object({
    key: z.string(),
    question: z.string(),
    order: z.number().int(),
  }),
});

export const collections = { plans, faq };
