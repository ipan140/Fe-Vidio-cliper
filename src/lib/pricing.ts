import type { CurrencyConfig } from '../config/site';
import type { Locale } from './i18n';

// en-US groups thousands with a comma (1,290); es-ES uses a period (1.290),
// where a comma instead reads as a decimal point (1,29). The pair guard on
// priceMonthly/priceYearly keeps the number itself identical across locales —
// this is the formatting that should differ.
const NUMBER_LOCALE: Record<Locale, string> = { en: 'en-US', es: 'es-ES' };

export function formatPrice(amount: number, currency: CurrencyConfig, locale: Locale): string {
  const figure = amount.toLocaleString(NUMBER_LOCALE[locale]);
  return currency.position === 'before'
    ? `${currency.symbol}${figure}`
    : `${figure}${currency.symbol}`;
}

// Floored on purpose: a badge that rounds up overstates the discount.
export function monthsFreeOnYearly(priceMonthly: number, priceYearly: number): number {
  if (priceMonthly === 0) return 0;
  return Math.max(0, Math.floor(12 - priceYearly / priceMonthly));
}
