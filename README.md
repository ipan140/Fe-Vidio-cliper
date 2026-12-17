# Despega

A bilingual (EN/ES) SaaS landing page template, built on Astro 7 and Tailwind
4. It's for developers and freelancers shipping a real launch page in English
and Spanish who don't want to hand-roll routing, hreflang, and translation
sync from scratch.

## What you got

- The full Astro 7 + Tailwind 4 source for a bilingual EN/ES landing page:
  hero, feature grid, social-proof strip, pricing table with a
  monthly/yearly toggle, FAQ, signup form, thanks page, privacy and terms
  pages, and a bilingual 404.
- Light and dark themes, a no-JavaScript fallback on every interactive
  piece, and a signup form that works with whichever email provider you
  already use (`docs/integrations.md`).
- The 35-test suite that guards EN/ES parity, pricing, routing, and SEO, so
  you find out about translation drift at build time rather than in
  production.
- `docs/deploy.md` for going live, and this README for everything else.

Despega is free and open source under the MIT license (see `LICENSE.md`).
Need a custom bilingual site instead? [Bravely Tech](https://bravelytech.com)
builds them.

## Quick start

```bash
npm install
npm run dev
```

Before you commit anything, run the gates:

```bash
npm run check && npm run build && npm test
```

`check` catches EN/ES copy drift through TypeScript's `satisfies`. `build`
throws on content pair-integrity violations — a missing translation file or a
price that drifted between locales. `test` covers the pairing and pricing
logic in isolation. All three must pass before you deploy.

## Customize this

Six files cover everything you'll typically touch, roughly in the order
you'll want them.

**`src/config/site.ts`** — brand name, nav keys, the signup provider target
(see `docs/integrations.md` for provider-specific values), currency, and
whether the hero shows the built-in mockup or your own screenshot. Start
here; most of the rest follows from what you set.

**`src/content/copy.en.ts`** — every English word on the site: hero copy,
feature cards, testimonials, logo names, signup and legal strings. It's typed
as `SiteCopy`, so if you delete a key here, TypeScript tells you at `npm run
check` rather than leaving a blank spot on the page.

**`src/content/copy.es.ts`** — the Spanish counterpart, `satisfies SiteCopy`.
Every key in the English file must exist here with the same shape; the
compiler enforces it (see below for what that looks like when you get it
wrong).

**`src/content/plans/*.md`** — your pricing, as EN/ES file pairs (`pro.md` +
`pro.es.md`). Prices, features included, and which plan is featured live in
frontmatter; the tagline and CTA label are the translated parts.

**`src/content/faq/*.md`** — your questions, same EN/ES pairing convention.
The answer is markdown body content, so you get real prose formatting instead
of a single-line string.

**`src/styles/theme.css`** — the palette and type tokens, as CSS custom
properties for light and dark. Change the accent color or swap fonts here;
nothing in a component hardcodes a hex value.

## Before your first deploy

Set your real domain in `astro.config.mjs`'s `site` value — currently
`https://despega.bravelytech.com`, the domain this repo's own demo deploys
to. Canonical URLs, hreflang alternates, the sitemap, and the `Sitemap:`
line `robots.txt` (`src/pages/robots.txt.ts`) emits at build time are all
derived from it — one value, nothing else to remember. Leave it as the demo
domain and every one of those points at a domain that isn't yours. `npm run
build` warns once, naming the file, if `site` is still the shipped value —
a check, not a substitute for changing it.

Also replace the placeholder legal copy on the privacy and terms pages
(`src/pages/privacy.astro`, `src/pages/terms.astro`, and their `/es/`
counterparts) — it's clearly marked filler, not real legal text, and it isn't
something you can launch with as-is.

And swap the two branded assets: `public/og.png` is the 1200×630 share card
`SEO.astro` wires into every page's `og:image` and `twitter:image`, and
`public/favicon.svg` is the brand triangle — both currently read Despega,
not your product. Skip them and every link a visitor shares from your site
previews mine. The card's URL is also built from `site` above, so even
after you swap the image, an unchanged `site` still serves it from
`despega.bravelytech.com` — set both together.

The same `site` check (`isDemoSiteUrl()` in `src/lib/site.ts`) also drives
`DemoBanner.astro`, rendered from `Base.astro` above every page: a one-line
notice that this is a template demo and Despega is not a real product,
linking to the storefront. The demo stays indexable — my own demo deploy is
the only free acquisition channel a one-person shop has — but a visitor who
lands on it from a search result should never mistake it for a live
product, and the banner is what makes that impossible rather than
`noindex` making the demo unfindable. The one exception is the demo's
privacy and terms pages: they're placeholder legal copy, so on the demo
domain they carry `noindex` (`isDemoPlaceholderPage()`, same file). On your
domain they index normally, so replace the placeholder copy first (see
above). There's nothing to remove — the moment you set `site` to your own
domain, the banner stops rendering and those two pages become indexable.
`robots.txt` allows crawling either way (no `Disallow`, demo or not) so the
demo is findable rather than hidden from the people it exists to reach.
(The 404 page still renders `<meta name="robots" content="noindex">` on
your own domain too, on purpose, through its own `noindex` prop, unrelated
to the demo check — a site's own error page isn't something a search
result should ever land on, demo or not.)

See `docs/deploy.md` for host-specific settings once the above is done.

## How the bilingual guarantee works

Two mechanisms, matched to two kinds of content.

**One-off copy** (`copy.en.ts` / `copy.es.ts`) is a single TypeScript object
per locale. The English file defines the shape as `SiteCopy`; the Spanish
file is declared `satisfies SiteCopy`, so deleting or forgetting a key fails
at `npm run check` — before the code runs, not after a visitor hits a blank
string in production. Delete `ctaPrimary` from the Spanish hero and you get:

```
src/content/copy.es.ts:10:3 - error ts(2741): Property 'ctaPrimary' is
missing in type '{ eyebrow: string; title: string; subtitle: string;
ctaSecondary: string; mockup: { label: string; domain: string; metric:
string; }; }' but required in type '{ eyebrow: string; title: string;
subtitle: string; ctaPrimary: string; ctaSecondary: string; mockup: {
label: string; domain: string; metric: string; }; }'.
```

**The markdown collections** (plans, FAQ) can't use `satisfies` — they're
files on disk, not object literals — so pairing is checked at build time
instead, in `src/lib/pairs.ts`. Forget `pro.es.md` and `npm run build` fails
with:

```
Error: plans: "pro" has no Spanish counterpart — expected
src/content/plans/pro.es.md to exist.
```

Drift a price between the two files — say the English plan is $29/mo and the
Spanish one says $39 — and you get:

```
Error: plans: "pro" field "priceMonthly" differs across locales —
EN=29, ES=39. Only translated copy may differ.
```

Both messages name the exact file and field, not just "something's wrong
with plans." That specificity is the point: it's the difference between a
build failure you can fix in ten seconds and a support ticket.

`satisfies` catches a missing key but not a mismatched array length — six
English feature cards and five Spanish ones both satisfy the same type.
`assertCopyParity()` in `src/lib/copy-parity.ts` runs at build time for
exactly that gap: it walks `copy.en.ts` and `copy.es.ts` in parallel and
throws on the first array whose length differs, naming the path (say,
`features.items`) and both counts.

One honest caveat: these guards run through `getPlanPairs()` and
`getFaqPairs()`, not on their own. If you delete the pricing or FAQ section
entirely — including its call to that function — the guard for that
collection goes with it, and a stray unpaired file underneath won't be
caught. The guarantee covers what's wired into a page, not the filesystem in
the abstract.

## Trade-offs I made

**No UI framework.** No React, Vue, or Svelte dependency. That means faster
installs, nothing to keep in version lockstep with Astro, and a smaller
`node_modules`. It also means the theme toggle, billing toggle, and signup
form are three small vanilla `<script>` blocks instead of framework
components — if you need real client-side interactivity beyond what's here,
you're adding your own framework, not fighting one that's already wired in.

**The hero mockup is markup, not an image.** `AppMockup.astro` is real HTML
and CSS built to look like a product screenshot. It inherits the theme
tokens automatically (dark mode, accent color) and renders correctly in both
locales without a designer re-exporting a PNG for each. The trade-off: it
isn't a real screenshot of your product, so it's less convincing than an
actual one. Swap it for your own image any time by setting `SITE.hero.visual
= 'image'` and pointing `SITE.hero.image` at your file.

**Both price sets render server-side.** The monthly and yearly prices are
both in the HTML on load; the billing toggle just shows and hides with CSS.
That's why prices are correct with JavaScript disabled — there's no client
fetch or re-render standing between a visitor and the number. The cost is
that you ship both price blocks in every page load instead of one.

**Text-only logos by default.** The social-proof row ships as styled company
names, not logo images — I didn't want to either fabricate marks or use real
companies' logos without their sign-off. Each entry takes an optional `mark`
field pointing at an SVG under `public/logos/`; set it and that entry renders
the image instead of the text.

## Adding a third language

1. Add the locale to `i18n.locales` in `astro.config.mjs`, and to `LOCALES`
   and the route table in `src/lib/i18n.ts`.
2. Write `copy.<locale>.ts`, `satisfies SiteCopy`, next to the existing two.
3. Add the third file to every plan and FAQ pair — `pro.<locale>.md`, and so
   on — and extend `pairByLocale` to check across three sets instead of two.
4. Duplicate the `/es/` page tree under `/<locale>/` with the translated
   slugs your new route table defines.

That covers the data. It does not cover the locale switch, and skipping this
part ships a switcher that's silently wrong from the third locale:
`otherLocale()` in `src/lib/i18n.ts` is a binary `locale === 'en' ? 'es' :
'en'`, and `LocaleSwitch.astro` renders exactly one anchor to "the other
locale." Neither has a notion of a third option. Two languages is a toggle;
three or more is a menu — you'll need to redesign `LocaleSwitch.astro` into
a small locale list or dropdown and replace `otherLocale()` with something
that returns every other locale, not just one. Budget for that as real UI
work, not a data-plumbing step.

## Tests

`src/**/*.test.ts` and the `vitest` dependency are development-only — they
exist to keep the pairing and pricing logic honest while building the
template, and to catch copy drift in isolation rather than at the end of a
full `astro build`. Deleting them doesn't reopen the array-length gap above:
`assertCopyParity()` runs from `src/content/copy.ts`, not from a test, so it
survives even if you drop `vitest` entirely. Delete both if you don't want
them shipping in your project.
