import { useLingui } from '@lingui/react/macro';

import type { SheetRest } from '@lorewyrm/plugin-api';

import { useLocalize } from '../rule-engine/use-localize';
import { rechargesOf, type Resource } from './resource-recharge';

export type RechargeText = (resource: Resource) => string | null;

export function useRechargeText(rests: readonly SheetRest[] = []): RechargeText {
  const { t } = useLingui();
  const localize = useLocalize();

  return (resource) => {
    const recharges = rechargesOf(rests, resource);
    const [first] = recharges;
    if (!first) {
      return null;
    }
    if (recharges.length === 1 && first.amount === 'all') {
      return localize(first.rest.label);
    }
    return recharges
      .map(({ rest, amount }) => `${localize(rest.label)}: ${amount === 'all' ? t`all` : amount}`)
      .join(' · ');
  };
}
