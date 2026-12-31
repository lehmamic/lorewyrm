import type { EntryHint } from './entry-details';

export type UnitPlace = 'single' | 'first' | 'middle' | 'last';

type UnitRow = { unit?: string; details: { hints: readonly EntryHint[] } };

// The place of each row among its neighbours of the same unit, and whether its notes repeat those of the first one.
export function unitPlaces(rows: readonly UnitRow[]): { place: UnitPlace; repeatsHints: boolean }[] {
  const first = new Map<string, string>();
  return rows.map(({ unit, details }, index) => {
    if (unit === undefined) {
      return { place: 'single', repeatsHints: false };
    }
    const hints = JSON.stringify(details.hints);
    const repeatsHints = first.get(unit) === hints;
    if (!first.has(unit)) {
      first.set(unit, hints);
    }
    const isAfter = rows[index - 1]?.unit === unit;
    const isBefore = rows[index + 1]?.unit === unit;
    const place = isAfter ? (isBefore ? 'middle' : 'last') : isBefore ? 'first' : 'single';
    return { place, repeatsHints };
  });
}
