import { describe, expect, it } from 'vitest';
import { otherLocale, routeKeyFromPath, routePath } from './i18n';

describe('routePath', () => {
  it('serves English from the root, unprefixed', () => {
    expect(routePath('home', 'en')).toBe('/');
    expect(routePath('thanks', 'en')).toBe('/thanks/');
  });

  it('translates Spanish slugs rather than prefixing English ones', () => {
    expect(routePath('home', 'es')).toBe('/es/');
    expect(routePath('thanks', 'es')).toBe('/es/gracias/');
    expect(routePath('privacy', 'es')).toBe('/es/privacidad/');
    expect(routePath('terms', 'es')).toBe('/es/terminos/');
  });
});

describe('routeKeyFromPath', () => {
  it('resolves both locales to the same key', () => {
    expect(routeKeyFromPath('/thanks/')).toBe('thanks');
    expect(routeKeyFromPath('/es/gracias/')).toBe('thanks');
  });

  it('resolves a path missing its trailing slash', () => {
    expect(routeKeyFromPath('/privacy')).toBe('privacy');
  });

  it('returns null for a path it does not own, such as the 404', () => {
    expect(routeKeyFromPath('/nope')).toBeNull();
  });

  it('resolves the Spanish home path without its trailing slash', () => {
    expect(routeKeyFromPath('/es')).toBe('home');
  });
});

describe('otherLocale', () => {
  it('flips the locale', () => {
    expect(otherLocale('en')).toBe('es');
    expect(otherLocale('es')).toBe('en');
  });
});
