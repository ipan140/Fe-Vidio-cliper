export type Locale = 'en' | 'es';

export const LOCALES = ['en', 'es'] as const satisfies readonly Locale[];
export const DEFAULT_LOCALE: Locale = 'en';

// Spanish routes use translated slugs, not an /es prefix on the English word.
// A Spanish-speaking visitor should never see /es/thanks.
// Trailing slashes throughout: Astro's directory build emits dist/thanks/index.html
// etc., so a route without one gives a canonical URL that disagrees with the
// sitemap's <loc> and takes a redirect hop on hosts (Cloudflare Pages, Netlify)
// that 308 the slash-less path to the slashed one.
const ROUTES = {
  home: { en: '/', es: '/es/' },
  thanks: { en: '/thanks/', es: '/es/gracias/' },
  privacy: { en: '/privacy/', es: '/es/privacidad/' },
  terms: { en: '/terms/', es: '/es/terminos/' },
} as const;

export type RouteKey = keyof typeof ROUTES;

const ROUTE_KEYS = Object.keys(ROUTES) as RouteKey[];

export function routePath(key: RouteKey, locale: Locale): string {
  return ROUTES[key][locale];
}

export function otherLocale(locale: Locale): Locale {
  return locale === 'en' ? 'es' : 'en';
}

function normalize(pathname: string): string {
  return pathname.replace(/\/+$/, '');
}

export function routeKeyFromPath(pathname: string): RouteKey | null {
  const path = normalize(pathname);
  const match = ROUTE_KEYS.find(
    (key) => normalize(ROUTES[key].en) === path || normalize(ROUTES[key].es) === path,
  );
  return match ?? null;
}
