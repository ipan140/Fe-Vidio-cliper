import { describe, expect, it } from 'vitest';
import { assertPairedFields, pairByLocale } from './pairs';

interface Plan {
  key: string;
  name: string;
  priceMonthly: number;
}

const entry = (id: string, data: Plan) => ({ id, data });

describe('pairByLocale', () => {
  it('pairs an EN file with its .es sibling', () => {
    const pairs = pairByLocale(
      [
        entry('pro', { key: 'pro', name: 'Pro', priceMonthly: 29 }),
        entry('pro.es', { key: 'pro', name: 'Pro', priceMonthly: 29 }),
      ],
      'plans',
    );
    expect(pairs).toHaveLength(1);
    expect(pairs[0].key).toBe('pro');
    expect(pairs[0].es.name).toBe('Pro');
  });

  it('names the missing file when Spanish is absent', () => {
    expect(() =>
      pairByLocale([entry('pro', { key: 'pro', name: 'Pro', priceMonthly: 29 })], 'plans'),
    ).toThrow('src/content/plans/pro.es.md');
  });

  it('names the missing file when English is absent', () => {
    expect(() =>
      pairByLocale([entry('pro.es', { key: 'pro', name: 'Pro', priceMonthly: 29 })], 'plans'),
    ).toThrow('src/content/plans/pro.md');
  });
});

describe('assertPairedFields', () => {
  const pairs = [
    {
      key: 'pro',
      en: { key: 'pro', name: 'Pro', priceMonthly: 29 },
      es: { key: 'pro', name: 'Pro', priceMonthly: 39 },
    },
  ];

  it('throws when a non-translatable field differs across the pair', () => {
    expect(() => assertPairedFields(pairs, ['priceMonthly'], 'plans')).toThrow(
      /priceMonthly/,
    );
  });

  it('reports both values so the drift is obvious', () => {
    expect(() => assertPairedFields(pairs, ['priceMonthly'], 'plans')).toThrow(/29.*39/s);
  });

  it('passes when only translatable copy differs', () => {
    expect(() => assertPairedFields(pairs, ['key'], 'plans')).not.toThrow();
  });
});
