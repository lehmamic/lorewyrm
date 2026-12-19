import { useCallback } from 'react';
import { useSearchParams } from 'react-router';

import { firstActiveRuleSystem, type RuleSystemOption } from '../rule-systems/rule-system-option';

const systemParam = 'system';

export function systemSearch(systemId: string): string {
  return new URLSearchParams({ [systemParam]: systemId }).toString();
}

export function systemIdOf(contentId: string): string {
  return contentId.split(':', 1)[0] ?? '';
}

export function useSelectedSystem(systems: readonly RuleSystemOption[]) {
  const [params, setParams] = useSearchParams();
  const requested = params.get(systemParam);
  const systemId = systems.find(({ id }) => id === requested)?.id ?? firstActiveRuleSystem(systems);
  const selectSystem = useCallback((id: string) => setParams(systemSearch(id), { replace: true }), [setParams]);

  return { systemId, selectSystem };
}
