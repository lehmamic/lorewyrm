import type { FacilitySize, FacilityTerms, HoldingTerms } from '@lorewyrm/plugin-api';

import type { Facilities } from './holding-state';

export type LimitUse = { id: string; label: string; used: number; max: number };

export function limitUses({ limits = [], facilities: terms }: HoldingTerms, held: Facilities): LimitUse[] {
  return limits.map(({ id, label, max }) => ({
    id,
    label,
    max,
    used: Object.values(held).filter(({ entry }) => terms[entry]?.limit === id).length,
  }));
}

export type FacilityLock =
  { kind: 'requirement'; text: string } | { kind: 'limit'; limit: LimitUse } | { kind: 'copies'; copies: number };

export function facilityLocks(terms: HoldingTerms, held: Facilities, entry: string): FacilityLock[] {
  const facility = terms.facilities[entry];
  if (!facility) {
    return [];
  }
  const { copies = 1, limit, requirements = [] } = facility;
  const full = limitUses(terms, held).find(({ id, used, max }) => id === limit && used >= max);
  const built = Object.values(held).filter((one) => one.entry === entry).length;
  return [
    ...requirements.filter(({ met }) => !met).map(({ text }): FacilityLock => ({ kind: 'requirement', text })),
    ...(full ? [{ kind: 'limit', limit: full } as const] : []),
    ...(built >= copies ? [{ kind: 'copies', copies } as const] : []),
  ];
}

export function nextSize({ sizes }: FacilityTerms, sizeId: string): FacilitySize | null {
  const next = sizes[sizes.findIndex(({ id }) => id === sizeId) + 1];
  return sizes.some(({ id }) => id === sizeId) && next?.enlarge ? next : null;
}
