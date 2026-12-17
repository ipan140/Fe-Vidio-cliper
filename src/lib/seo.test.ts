import { describe, expect, it } from 'vitest';
import { alternatesFor, canonicalFor, robotsContentFor } from './seo';

const SITE = 'https://despega.example';

describe('canonicalFor', () => {
  it('builds an absolute URL per locale', () => {
    expect(canonicalFor('home', 'en', SITE)).toBe('https://despega.example/');
    expect(canonicalFor('thanks', 'es', SITE)).toBe('https://despega.example/es/gracias/');
  });

  it('tolerates a trailing slash on the site URL', () => {
    expect(canonicalFor('terms', 'en', 'https://despega.example/')).toBe(
      'https://despega.example/terms/',
    );
  });
});

describe('alternatesFor', () => {
  it('emits en, es, and x-default', () => {
    expect(alternatesFor('thanks', SITE)).toEqual([
      { hreflang: 'en', href: 'https://despega.example/thanks/' },
      { hreflang: 'es', href: 'https://despega.example/es/gracias/' },
      { hreflang: 'x-default', href: 'https://despega.example/thanks/' },
    ]);
  });

  it('points x-default at the default locale', () => {
    const alternates = alternatesFor('home', SITE);
    const xDefault = alternates.find((link) => link.hreflang === 'x-default');
    const english = alternates.find((link) => link.hreflang === 'en');
    expect(xDefault?.href).toBe(english?.href);
  });
});

describe('robotsContentFor', () => {
  it('is noindex when the page asks for it (e.g. 404)', () => {
    expect(robotsContentFor(true)).toBe('noindex');
  });

  it('is absent otherwise', () => {
    expect(robotsContentFor(false)).toBeNull();
  });
});
