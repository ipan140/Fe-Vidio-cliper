import { beforeEach, describe, expect, it, vi } from 'vitest';
import { isDemoPlaceholderPage, isDemoSiteUrl } from './site';

describe('isDemoSiteUrl', () => {
  it('is true for the shipped demo domain', () => {
    expect(isDemoSiteUrl(new URL('https://despega.bravelytech.com'))).toBe(true);
  });

  it('is false for a buyer domain', () => {
    expect(isDemoSiteUrl(new URL('https://launchpage.io'))).toBe(false);
  });

  it('is not fooled by the demo hostname appearing as a subdomain', () => {
    expect(isDemoSiteUrl(new URL('https://despega.bravelytech.com.evil.example'))).toBe(false);
  });
});

// warnIfDemoSiteUrl tracks "have I already warned" in module-scope state, so
// each test needs a fresh module instance rather than the shared import above.
describe('warnIfDemoSiteUrl', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('warns on the demo domain, naming the file', async () => {
    const { warnIfDemoSiteUrl } = await import('./site');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnIfDemoSiteUrl(new URL('https://despega.bravelytech.com'));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('astro.config.mjs'));
    warn.mockRestore();
  });

  it('warns only once across multiple calls in the same build', async () => {
    const { warnIfDemoSiteUrl } = await import('./site');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnIfDemoSiteUrl(new URL('https://despega.bravelytech.com'));
    warnIfDemoSiteUrl(new URL('https://despega.bravelytech.com'));
    warnIfDemoSiteUrl(new URL('https://despega.bravelytech.com'));
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('stays silent for a buyer domain', async () => {
    const { warnIfDemoSiteUrl } = await import('./site');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    warnIfDemoSiteUrl(new URL('https://launchpage.io'));
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe('isDemoPlaceholderPage', () => {
  const demo = new URL('https://despega.bravelytech.com');
  const buyer = new URL('https://launchpage.io');

  it('flags the demo deploy\'s privacy and terms pages', () => {
    expect(isDemoPlaceholderPage(demo, 'privacy')).toBe(true);
    expect(isDemoPlaceholderPage(demo, 'terms')).toBe(true);
  });

  it('leaves the rest of the demo indexable', () => {
    expect(isDemoPlaceholderPage(demo, 'home')).toBe(false);
    expect(isDemoPlaceholderPage(demo, null)).toBe(false);
  });

  it('never flags a buyer\'s own policies', () => {
    expect(isDemoPlaceholderPage(buyer, 'privacy')).toBe(false);
    expect(isDemoPlaceholderPage(buyer, 'terms')).toBe(false);
  });
});
