import type { Locale } from '../i18n/locale';

export function byTitle<T extends { readonly title: string }>(encounters: readonly T[], locale: Locale): T[] {
  const collator = new Intl.Collator(locale, { numeric: true });
  return [...encounters].sort((left, right) => collator.compare(left.title, right.title));
}
