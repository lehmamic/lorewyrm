import { useCallback } from 'react';

import { optionalParameter, type UrlSchema, urlSearchOf, useUrlState } from '../routing/url-state';
import { firstActiveRuleSystem, type RuleSystemOption } from '../rule-systems/rule-system-option';
import { compendiumFilterSchema, type CompendiumFilterState } from './use-compendium-filters';

const systemSchema: UrlSchema<CompendiumFilterState & { system: string | null }> = {
  system: optionalParameter('system'),
  type: compendiumFilterSchema.type,
  search: compendiumFilterSchema.search,
  facets: compendiumFilterSchema.facets,
};

export function systemSearch(systemId: string, filters?: CompendiumFilterState): string {
  return urlSearchOf(systemSchema, { system: systemId, ...filters });
}

export function systemIdOf(contentId: string): string {
  return contentId.split(':', 1)[0] ?? '';
}

export function useSelectedSystem(systems: readonly RuleSystemOption[]) {
  const [{ system }, change] = useUrlState(systemSchema);
  const defaultId = firstActiveRuleSystem(systems);
  const systemId = systems.find(({ id }) => id === system)?.id ?? defaultId;
  const selectSystem = useCallback(
    (id: string) => change({ system: id === defaultId ? null : id, type: null, search: '', facets: [] }),
    [change, defaultId],
  );

  return { systemId, selectSystem, linkSearch: systemId === defaultId ? undefined : systemSearch(systemId) };
}
