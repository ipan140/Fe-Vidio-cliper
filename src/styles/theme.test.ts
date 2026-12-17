import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const css = readFileSync(fileURLToPath(new URL('./theme.css', import.meta.url)), 'utf8');

// Light lives in :root, dark in [data-theme='dark'] — the prefers-color-scheme
// block is a duplicate of the latter for no-JS visitors, not a third theme.
const THEME_SELECTORS: Record<string, RegExp> = {
  light: /:root\s*\{([^}]*)\}/,
  dark: /\[data-theme=['"]dark['"]\]\s*\{([^}]*)\}/,
};

function tokenValue(theme: string, token: string): string {
  const selector = THEME_SELECTORS[theme];
  const block = css.match(selector);
  const value = block?.[1].match(new RegExp(`${token}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
  if (!value) throw new Error(`token ${token} not found for theme "${theme}"`);
  return value;
}

// WCAG 2.1 relative luminance and contrast ratio, implemented directly rather
// than pulled in as a dependency — it's fifteen lines of arithmetic and this
// is the only place that needs it.
function relativeLuminance(hex: string): number {
  const channel = (byte: number) => {
    const srgb = byte / 255;
    return srgb <= 0.03928 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = [hex.slice(1, 3), hex.slice(3, 5), hex.slice(5, 7)].map((part) =>
    channel(parseInt(part, 16)),
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(a: string, b: string): number {
  const [lighter, darker] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x);
  return (lighter + 0.05) / (darker + 0.05);
}

const AA_TEXT_MINIMUM = 4.5;
const THEMES = ['light', 'dark'];
const TEXT_TOKENS = ['--ink', '--ink-soft', '--ink-faint'];
const BACKGROUND_TOKENS = ['--paper', '--paper-raised', '--accent-wash'];

// Regression coverage for the accent-wash failure: --ink-faint was only ever
// checked against --paper, so it could clear review there and still fail
// against --accent-wash, which several components use as a section background.
describe('theme contrast', () => {
  it.each(THEMES)('%s text tokens clear AA on every background', (theme) => {
    for (const textToken of TEXT_TOKENS) {
      const text = tokenValue(theme, textToken);
      for (const backgroundToken of BACKGROUND_TOKENS) {
        const background = tokenValue(theme, backgroundToken);
        const ratio = contrastRatio(text, background);
        expect(
          ratio,
          `${theme}: ${textToken} on ${backgroundToken} = ${ratio.toFixed(2)}`,
        ).toBeGreaterThanOrEqual(AA_TEXT_MINIMUM);
      }
    }
  });
});
