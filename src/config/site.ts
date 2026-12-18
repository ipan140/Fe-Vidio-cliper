export interface CurrencyConfig {
  symbol: string;
  position: 'before' | 'after';
}

export interface SignupConfig {
  action: string;
  method: 'POST' | 'GET';
  emailField: string;
  hidden: Record<string, string>;
  // Name of the honeypot input SignupForm.astro renders off-screen. Bots
  // that fill in every field fill this one too; a human never reaches it
  // (it's tabindex="-1" and aria-hidden). The name only matters to
  // providers that recognize it as a honeypot by convention — see
  // docs/integrations.md for which do, and for Mailchimp, whose honeypot
  // field name is generated per form rather than fixed.
  honeypotField: string;
}

export const SITE = {
  name: 'Clipper Studio',
  nav: ['features', 'pricing', 'faq'] as const,
  hero: {
    visual: 'mockup' as 'mockup' | 'image',
    // Swap in your own screenshot. It is rendered at 1200x760 with object-cover,
    // so a roughly 3:2 image crops cleanly; anything far off that ratio should
    // get the width/height in Hero.astro updated to match rather than be
    // squeezed into this one.
    image: '',
  },
  currency: { symbol: '$', position: 'before' } satisfies CurrencyConfig,
  signup: {
    // Point this at your email provider. See docs/integrations.md for the
    // exact action, field name, and hidden fields each provider expects.
    // 'demo' is the out-of-the-box mode: no request is sent and a submit
    // lands on the thanks page, so the flow can be tried before wiring a
    // provider. Replace it before launch.
    action: 'demo',
    method: 'POST',
    emailField: 'email',
    // Annotated rather than left to inference: an empty literal infers as `{}`,
    // which makes Object.entries yield `unknown` values. The form renders these
    // into hidden inputs, so they need to stay `string`.
    hidden: {} as Record<string, string>,
    // '_gotcha' is Formspree's own convention and also the default Basin
    // and Getform ship with (both let you rename it in their dashboard) —
    // one name covers most of the providers documented in
    // docs/integrations.md. Mailchimp is the exception: its honeypot field
    // name is generated per embed, not fixed — see docs/integrations.md.
    honeypotField: '_gotcha',
  } satisfies SignupConfig,
};

export type NavKey = (typeof SITE.nav)[number];
