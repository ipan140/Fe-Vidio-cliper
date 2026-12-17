import type { APIRoute } from 'astro';

// Generated rather than a static public/robots.txt file so the Sitemap line
// always names the configured `site`, not whatever domain this repo shipped
// with — a buyer who sets `site` and rebuilds gets a robots.txt that matches,
// with nothing to remember to edit by hand.
export const GET: APIRoute = ({ site }) => {
  const sitemapUrl = new URL('sitemap-index.xml', site);
  const body = `User-agent: *\nAllow: /\n\nSitemap: ${sitemapUrl.href}\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain' } });
};
