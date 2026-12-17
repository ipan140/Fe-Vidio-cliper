import { DEFAULT_LOCALE, LOCALES, routePath, type Locale, type RouteKey } from './i18n';

export interface AlternateLink {
  hreflang: string;
  href: string;
}

export function canonicalFor(key: RouteKey, locale: Locale, site: string): string {
  return new URL(routePath(key, locale), site).href;
}

export function alternatesFor(key: RouteKey, site: string): AlternateLink[] {
  const perLocale = LOCALES.map((locale) => ({
    hreflang: locale,
    href: canonicalFor(key, locale, site),
  }));
  return [
    ...perLocale,
    { hreflang: 'x-default', href: canonicalFor(key, DEFAULT_LOCALE, site) },
  ];
}

export function robotsContentFor(noindex: boolean): string | null {
  return noindex ? 'noindex' : null;
}
