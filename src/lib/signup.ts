import { SITE, type SignupConfig } from '../config/site';

export function assertSignupConfigured(): void {
  const { action, emailField, hidden, honeypotField } = SITE.signup;
  if (action.length === 0) {
    throw new Error(
      'site.signup.action is empty. Set it to your provider endpoint, a mailto: address, ' +
        "or 'demo' — see docs/integrations.md. A form that posts nowhere loses real signups.",
    );
  }

  // The honeypot renders unconditionally (see SignupForm.astro), so a blank
  // name would ship a nameless input on the shipped default, not just a
  // real deploy.
  if (honeypotField.trim().length === 0) {
    throw new Error(
      'site.signup.honeypotField is empty — the honeypot input is always rendered, so it ' +
        "always needs a name. Set it to your provider's convention or leave the shipped default.",
    );
  }

  // A duplicate name would render two inputs sharing it — which value a
  // provider reads then depends on its own parsing, not on anything this
  // template controls.
  if (honeypotField === emailField || honeypotField in hidden) {
    throw new Error(
      `site.signup.honeypotField ("${honeypotField}") duplicates another field name in ` +
        'site.signup — SignupForm would render two inputs with the same name. Pick a name ' +
        "that isn't used elsewhere in signup.emailField or signup.hidden.",
    );
  }
}

// The shipped default. No request leaves the page; a submit behaves like a
// success and lands on the thanks page, so the whole flow is testable before
// a provider exists.
export function isDemoSignup(config: SignupConfig): boolean {
  return config.action === 'demo';
}

// Deliberately loose: the provider is the real validator. This only catches
// obvious typos before spending a round trip.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
  return EMAIL.test(value.trim());
}

// A human never reaches the honeypot — it's off-screen, tabindex="-1", and
// aria-hidden — so any value in it means the field was filled by automation,
// not typed. Trimmed to match isValidEmail's own treatment of whitespace.
export function isHoneypotFilled(value: string): boolean {
  return value.trim().length > 0;
}

export function buildSignupRequest(
  config: SignupConfig,
  email: string,
): { url: string; init: RequestInit } {
  const fields = new URLSearchParams({ ...config.hidden, [config.emailField]: email });

  if (config.method === 'GET') {
    const url = new URL(config.action);
    for (const [key, value] of fields) url.searchParams.set(key, value);
    return { url: url.href, init: { method: 'GET' } };
  }

  return {
    url: config.action,
    init: {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: fields,
    },
  };
}
