export interface PairedEntry<T> {
  id: string;
  data: T;
}

export interface LocalePair<T> {
  key: string;
  en: T;
  es: T;
}

const ES_SUFFIX = '.es';

export function pairByLocale<T>(
  entries: PairedEntry<T>[],
  collection: string,
): LocalePair<T>[] {
  const english = new Map<string, T>();
  const spanish = new Map<string, T>();

  for (const { id, data } of entries) {
    if (id.endsWith(ES_SUFFIX)) {
      spanish.set(id.slice(0, -ES_SUFFIX.length), data);
    } else {
      english.set(id, data);
    }
  }

  for (const key of english.keys()) {
    if (!spanish.has(key)) {
      throw new Error(
        `${collection}: "${key}" has no Spanish counterpart — expected src/content/${collection}/${key}.es.md to exist.`,
      );
    }
  }
  for (const key of spanish.keys()) {
    if (!english.has(key)) {
      throw new Error(
        `${collection}: "${key}.es" has no English counterpart — expected src/content/${collection}/${key}.md to exist.`,
      );
    }
  }

  return [...english.entries()].map(([key, en]) => ({ key, en, es: spanish.get(key)! }));
}

export function assertPairedFields<T>(
  pairs: LocalePair<T>[],
  fields: readonly (keyof T)[],
  collection: string,
): void {
  for (const pair of pairs) {
    for (const field of fields) {
      if (pair.en[field] !== pair.es[field]) {
        throw new Error(
          `${collection}: "${pair.key}" field "${String(field)}" differs across locales — ` +
            `EN=${JSON.stringify(pair.en[field])}, ES=${JSON.stringify(pair.es[field])}. ` +
            `Only translated copy may differ. Reconcile ` +
            `src/content/${collection}/${pair.key}.md and ` +
            `src/content/${collection}/${pair.key}.es.md.`,
        );
      }
    }
  }
}
