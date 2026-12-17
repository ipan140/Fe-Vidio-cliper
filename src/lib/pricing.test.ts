import { describe, expect, it } from 'vitest';
import { formatPrice, monthsFreeOnYearly } from './pricing';

const usd = { symbol: '$', position: 'before' } as const;
const eur = { symbol: '€', position: 'after' } as const;

describe('formatPrice', () => {
  it('places the symbol per configuration', () => {
    expect(formatPrice(29, usd, 'en')).toBe('$29');
    expect(formatPrice(29, eur, 'en')).toBe('29€');
  });

  it('renders a free plan as zero, not blank', () => {
    expect(formatPrice(0, usd, 'en')).toBe('$0');
  });

  it('groups thousands with a comma in English', () => {
    expect(formatPrice(12900, usd, 'en')).toBe('$12,900');
  });

  it('groups thousands with a period in Spanish', () => {
    expect(formatPrice(12900, usd, 'es')).toBe('$12.900');
  });

  it('renders the same amount differently per locale', () => {
    expect(formatPrice(12900, usd, 'en')).not.toBe(formatPrice(12900, usd, 'es'));
  });
});

describe('monthsFreeOnYearly', () => {
  it('reports the whole months saved by paying yearly', () => {
    expect(monthsFreeOnYearly(29, 290)).toBe(2);
  });

  it('returns 0 when yearly is twelve times monthly', () => {
    expect(monthsFreeOnYearly(29, 348)).toBe(0);
  });

  it('returns 0 for a free plan rather than dividing by zero', () => {
    expect(monthsFreeOnYearly(0, 0)).toBe(0);
  });

  it('floors partial savings so the badge never overstates', () => {
    expect(monthsFreeOnYearly(30, 315)).toBe(1);
  });
});
