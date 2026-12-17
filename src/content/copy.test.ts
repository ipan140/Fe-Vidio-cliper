import { describe, expect, it } from 'vitest';
import { COPY_EN } from './copy.en';
import { COPY_ES } from './copy.es';
import { copyFor } from './copy';

function leafKeys(value: unknown, prefix = ''): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry, index) => leafKeys(entry, `${prefix}[${index}]`));
  }
  if (value !== null && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, child]) =>
      leafKeys(child, prefix ? `${prefix}.${key}` : key),
    );
  }
  return [prefix];
}

describe('bilingual copy', () => {
  // `satisfies SiteCopy` already catches missing keys at compile time. This
  // catches the case types cannot see: an array with a different length, so
  // one locale renders five features and the other six.
  it('has identical key paths in both locales', () => {
    expect(leafKeys(COPY_ES)).toEqual(leafKeys(COPY_EN));
  });

  it('translates the strings a visitor reads first', () => {
    expect(COPY_ES.hero.title).not.toBe(COPY_EN.hero.title);
    expect(COPY_ES.nav.pricing).not.toBe(COPY_EN.nav.pricing);
  });

  it('selects by locale', () => {
    expect(copyFor('es').nav.pricing).toBe('Precios');
    expect(copyFor('en').nav.pricing).toBe('Pricing');
  });
});
