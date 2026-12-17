// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

// Buyers set `site` to their own domain before the first deploy — canonical
// URLs, hreflang alternates, robots.txt and the sitemap all derive from it.
export default defineConfig({
  site: 'https://despega.bravelytech.com',
  output: 'static',
  i18n: {
    defaultLocale: 'en',
    locales: ['en', 'es'],
    routing: { prefixDefaultLocale: false },
  },
  integrations: [
    sitemap({
      // /dashboard and /login are internal tooling behind auth — never index them.
      filter: (page) => !page.includes('/404') && !page.includes('/dashboard') && !page.includes('/login'),
    }),
  ],
  vite: { plugins: [tailwindcss()] },
});
