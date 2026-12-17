import type { RouteKey } from './i18n';

const DEMO_HOSTNAME = 'despega.bravelytech.com';

// Detection only, not enforcement. despega.bravelytech.com is the correct
// site value when this repo builds its own demo, and the wrong one once
// it's a buyer's unconfigured copy — the hostname alone can't tell those two
// cases apart, so this can only ever warn, never fail the build. A buyer's
// first `npm install && npm run build` has to succeed and show a working
// site before they've touched any config; that first run is the promise the
// six-file customization path in the README sells.
export function isDemoSiteUrl(site: URL): boolean {
  return site.hostname === DEMO_HOSTNAME;
}

// The demo's privacy and terms pages are placeholder legal copy for a
// product that doesn't exist, so the demo deploy keeps them out of search
// results. The rest of the demo stays indexable on purpose (see README). On
// any other domain they index normally; by then they should hold the
// buyer's real policies.
const DEMO_PLACEHOLDER_ROUTES: readonly RouteKey[] = ['privacy', 'terms'];

export function isDemoPlaceholderPage(site: URL, routeKey: RouteKey | null): boolean {
  return isDemoSiteUrl(site) && routeKey !== null && DEMO_PLACEHOLDER_ROUTES.includes(routeKey);
}

// SEO.astro calls this once per page, but the message is about the whole
// build, not any one route — repeating it per page interleaved with
// Astro's own route-by-route output reads as a bug, not a notice. This flag
// collapses that to a single, clearly separated warning per build.
let hasWarned = false;

// Runs at build time from SEO.astro, which every page renders through.
// Prints to stderr rather than failing the build — see isDemoSiteUrl for
// why the hostname alone can only ever justify a warning.
export function warnIfDemoSiteUrl(site: URL): void {
  if (hasWarned || !isDemoSiteUrl(site)) return;
  hasWarned = true;
  console.warn(
    `\nwarning: site in astro.config.mjs is still "${DEMO_HOSTNAME}" — canonical URLs, ` +
      `hreflang alternates, and the sitemap will all point at the template author's demo ` +
      `domain until you change it.\n`,
  );
}
