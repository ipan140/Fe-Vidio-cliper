import type { NavKey } from '../config/site';
import type { IconName } from '../lib/icons';

const FEATURE_ITEMS: { icon: IconName; title: string; body: string }[] = [
  {
    icon: 'globe',
    title: 'Multi-language subtitles',
    body: 'Extract and slice .srt subtitles in Indonesian, English, Japanese, Korean, or all available tracks.',
  },
  {
    icon: 'bolt',
    title: 'AI Moment Detection',
    body: 'Connect Gemini, OpenAI, DeepSeek, Zephrouter, or Ollama to pick the best viral moments automatically.',
  },
  {
    icon: 'palette',
    title: 'CapCut-ready Aspect Ratios',
    body: 'Render clips in 9:16, 16:9, 1:1, 4:5, 3:4, 4:3, or 21:9 with custom thumbnails and hooks.',
  },
  {
    icon: 'inbox',
    title: '4 Platform Drafts',
    body: 'Every clip comes with ready-to-edit drafts for TikTok script, IG carousel, X thread, and LinkedIn.',
  },
  {
    icon: 'shield',
    title: 'Human-in-the-loop Review',
    body: 'Nothing is auto-published. Approve, request edits, or reject clips—and the AI learns from your feedback.',
  },
  {
    icon: 'search',
    title: 'Batch & Group Ingest',
    body: 'Import a single YouTube link, upload local video files, or batch-ingest entire campaigns in one group.',
  },
];

export const COPY_EN = {
  meta: {
    title: 'Clipper Studio — AI Video Clipping & Content Repurposing',
    description:
      'Turn long-form YouTube videos into vertical 9:16 clips with .srt subtitles and 4 platform text drafts.',
  },
  demoBanner: {
    body: 'Clipper Studio · AI Video Repurposing Workspace.',
    cta: 'Open Dashboard',
  },
  nav: {
    features: 'Features',
    pricing: 'Pricing',
    faq: 'FAQ',
  } satisfies Record<NavKey, string>,
  auth: {
    signIn: 'Sign in',
    dashboard: 'Dashboard',
  },
  hero: {
    eyebrow: 'For teams shipping to two markets',
    title: 'Launch in English and Spanish on day one.',
    subtitle:
      'Stop maintaining two sites. Despega ships one codebase that serves both languages, with the routing, metadata, and copy structure already handled.',
    ctaPrimary: 'Get early access',
    ctaSecondary: 'See pricing',
    // The mockup's own strings. They are demo content a buyer replaces, and
    // the label is what assistive tech reads instead of the illustration —
    // so it must describe the visual, not repeat the headline above it.
    mockup: {
      label: 'Product dashboard preview: monthly signups, up 24 percent',
      domain: 'example.com',
      metric: '+24%',
    },
  },
  features: {
    heading: 'Everything a launch needs',
    subheading: 'The parts you would otherwise build twice.',
    // Annotated so `icon` is the IconName union rather than widening to
    // `string`. That is what makes a mistyped key a build error in both
    // locales instead of a blank icon nobody notices until a buyer does.
    items: FEATURE_ITEMS,
  },
  logos: {
    heading: 'Trusted by teams shipping across borders',
    items: [
      { name: 'Northwind', mark: '' },
      { name: 'Meridian', mark: '' },
      { name: 'Atacama', mark: '' },
      { name: 'Solvento', mark: '' },
      { name: 'Cardinal', mark: '' },
    ],
  },
  testimonials: {
    heading: 'What teams say',
    items: [
      {
        quote:
          'We had a Spanish landing page live the same afternoon. The build catching our missing translations saved us from shipping half a page.',
        name: 'Elena Ruiz',
        role: 'Head of Growth',
        company: 'Meridian',
      },
      {
        quote:
          'I have bought a lot of templates. This is the first one where I did not have to rip out a form integration I did not want.',
        name: 'Tom Alderman',
        role: 'Founder',
        company: 'Northwind',
      },
    ],
  },
  pricing: {
    heading: 'Simple pricing',
    subheading: 'Every plan includes both languages.',
    monthly: 'Monthly',
    yearly: 'Yearly',
    // Names the toggle's role="group". Without it a screen-reader user hears
    // "group" and has to infer the purpose from the two button labels.
    billingToggleLabel: 'Billing period',
    perMonth: '/mo',
    perYear: '/yr',
    savingsBadge: 'months free',
    featuredLabel: 'Most popular',
  },
  faq: {
    heading: 'Questions',
    subheading: 'If yours is not here, the signup form reaches me directly.',
  },
  signup: {
    heading: 'Get early access',
    body: 'Leave your email and I will send the launch details.',
    emailLabel: 'Email address',
    emailPlaceholder: 'you@example.com',
    submit: 'Request access',
    sending: 'Sending…',
    errorGeneric: 'Something went wrong. Please try again.',
    errorInvalidEmail: 'Enter a valid email address.',
  },
  // The closing band restates the offer in one line. It must not repeat the
  // hero's headline — that text is already the page's h1, and a visitor
  // scrolling past would read it twice.
  cta: { title: 'Ready to ship in two languages?' },
  thanks: {
    title: 'You are on the list',
    body: 'Thanks for signing up. I will be in touch before launch.',
    back: 'Back to the homepage',
  },
  notFound: {
    title: 'Page not found',
    body: 'That link does not lead anywhere.',
    home: 'Go to the homepage',
  },
  legal: {
    privacyTitle: 'Privacy policy',
    termsTitle: 'Terms of service',
    // Meta descriptions. The placeholder body must not be reused here — it
    // reads "replace this before launch", which is not what should appear in
    // a search result or a shared link.
    privacyDescription: 'How this site collects, uses, and stores your information.',
    termsDescription: 'The terms that apply when you use this site.',
    placeholder:
      'Replace this text with your own policy before launch. It is placeholder copy, not legal advice.',
  },
  footer: {
    tagline: 'A bilingual landing page template.',
    rights: 'All rights reserved.',
    privacy: 'Privacy',
    terms: 'Terms',
  },
  a11y: {
    skipToContent: 'Skip to content',
    toggleTheme: 'Toggle dark mode',
    switchLanguage: 'Ver en español',
    // Screen readers already announce "navigation" for the landmark, so
    // these name what the nav is for without repeating that word.
    primaryNav: 'Main',
    legalNav: 'Legal',
  },
};

export type SiteCopy = typeof COPY_EN;
