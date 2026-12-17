import type { Locale } from '../lib/i18n';
import { assertCopyParity } from '../lib/copy-parity';
import { COPY_EN, type SiteCopy } from './copy.en';
import { COPY_ES } from './copy.es';

// Runs once, at module load, so it fires for every build regardless of
// which page imports copyFor first — unlike getPlanPairs()/getFaqPairs(),
// this guard isn't opt-in per page.
assertCopyParity(COPY_EN, COPY_ES);

export function copyFor(locale: Locale): SiteCopy {
  return locale === 'es' ? COPY_ES : COPY_EN;
}

export type { SiteCopy };
