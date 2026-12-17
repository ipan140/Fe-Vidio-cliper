// `satisfies SiteCopy` checks shape, not array length — six English features
// and five Spanish ones both satisfy `{icon,title,body}[]`. This walks both
// copy trees in parallel and fails on the first length mismatch it finds, so
// the guarantee holds even for a buyer who deletes copy.test.ts.
export function assertCopyParity(en: unknown, es: unknown, path = ''): void {
  if (Array.isArray(en) && Array.isArray(es)) {
    if (en.length !== es.length) {
      throw new Error(
        `copy: "${path}" has ${en.length} entries in English but ${es.length} in Spanish — ` +
          `arrays must have the same length in both locales.`,
      );
    }
    en.forEach((item, index) => assertCopyParity(item, es[index], `${path}[${index}]`));
    return;
  }
  if (en !== null && typeof en === 'object' && es !== null && typeof es === 'object') {
    for (const key of Object.keys(en as Record<string, unknown>)) {
      assertCopyParity(
        (en as Record<string, unknown>)[key],
        (es as Record<string, unknown>)[key],
        path ? `${path}.${key}` : key,
      );
    }
  }
}
