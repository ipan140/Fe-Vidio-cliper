# Deploying

Before anything else, set your real domain — see the README's "Before your
first deploy" section for why it matters: `site` in `astro.config.mjs`.

Canonical URLs, the hreflang alternates `SEO.astro` renders, the sitemap
`@astrojs/sitemap` generates, and the `Sitemap:` line `robots.txt`
(`src/pages/robots.txt.ts`) emits are all derived from `site` at build
time. Leave it as the shipped `despega.bravelytech.com` demo value and every
canonical, every alternate link, every `<loc>` in `sitemap-index.xml`, and
`robots.txt` itself point at this template's demo domain instead of yours —
`npm run build` prints a warning naming the file if you forget, but it
won't fail the build, so don't rely on it as your only check.

`site` also builds the absolute `og:image` and `twitter:image` URLs
`SEO.astro` renders — leave it as the placeholder and the 1200×630 share
card at `public/og.png` keeps being served from `despega.bravelytech.com`
even after you've swapped the image file itself for your own.

The build is fully static (`output: 'static'` in `astro.config.mjs`), so any
host that serves plain files works — there's nothing Cloudflare-specific in
the repo itself, no adapter, no config file it depends on. Cloudflare Pages
is documented first because that's what the storefront listing promises, not
because the build needs it; the settings below are just what a static Astro
build expects from any host that asks for a build command and an output
directory.

## Cloudflare Pages

- **Build command:** `npm run build`
- **Output directory:** `dist`
- **Node version:** pinned to 24 by `.node-version` at the repo root, which
  Cloudflare reads on its own. Astro needs Node 22.23.4 or newer
  (`engines.node` in `package.json`); Cloudflare's default runtime is older,
  and without the pin the build fails. Leave the file in place.

Connect the repo, set the build command and output directory, and push. No environment
variables are required unless your signup provider needs one — see
`docs/integrations.md`.

## Any other static host

Netlify, Vercel, GitHub Pages, or a plain object-storage bucket behind a
CDN all work the same way: run `npm run build`, upload the contents of
`dist/`, done. The only host-specific settings are the build command and
output directory above — there's no server runtime to configure because
there isn't one.
