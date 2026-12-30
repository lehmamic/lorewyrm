import { useEffect, useMemo, useState } from 'react';

import {
  type CharacterDraft,
  type Holding,
  holdingAnswerErrors,
  type HoldingRequest,
  type HoldingTerms,
  type PluginPack,
} from '@lorewyrm/plugin-api';

import { useLocale } from '../../i18n/locale-provider';
import { usePluginHost } from '../../rule-engine/plugin-host-context';
import { useRuleEntries } from '../../rule-engine/rule-entries/rule-entries-context';
import { OfferStatus, useOfferedEntries } from '../../rule-engine/rule-entries/use-offered-entries';
import { facilitiesOf, hasHolding } from './holding-state';

type Answer = { terms: HoldingTerms | null; hasFailed: boolean };

export type AskedHolding = {
  status: OfferStatus;
  holding: Holding;
  // Null when the rules allow the character none.
  terms: HoldingTerms | null;
  retry: () => void;
};

const isWhole = (value: unknown, least: number) => Number.isInteger(value) && Number(value) >= least;

// Why: a plugin is a script, so its answer can break the contract.
function isUsable({ turnDays, facilities }: HoldingTerms): boolean {
  return (
    isWhole(turnDays, 1) &&
    Object.values(facilities).every(
      ({ sizes, orders = [] }) =>
        [...sizes, ...sizes.flatMap(({ enlarge }) => enlarge ?? [])].every(
          ({ cost, days }) => isWhole(cost.amount, 0) && isWhole(days, 0),
        ) && orders.every(({ days, cost }) => isWhole(days, 1) && (!cost || isWhole(cost.amount, 0))),
    )
  );
}

// Null when there is nothing to show: no holding in the pack, or none for this character.
export function useHolding(pack: PluginPack, pluginId: string, character: CharacterDraft): AskedHolding | null {
  const { holding } = pack;
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;
  const offered = useOfferedEntries(pack, holding?.facilities);
  const rules = useOfferedEntries(pack, holding?.rules);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [attempt, setAttempt] = useState(0);
  const isOffered = offered.status === OfferStatus.Ready && rules.status === OfferStatus.Ready;
  const stored = facilitiesOf(character.play);
  const asked = useMemo(
    () =>
      JSON.stringify({
        facilities: [...new Set(offered.items.map(({ entry }) => entry.id))],
        rules: rules.items.map(({ entry }) => entry.id),
      }),
    [offered.items, rules.items],
  );
  const held = Object.values(stored)
    .map(({ entry }) => entry)
    .join(' ');

  useEffect(() => {
    if (!holding || !isOffered) {
      return;
    }
    let active = true;
    const { facilities, rules: ruleIds } = JSON.parse(asked) as Omit<HoldingRequest, 'character'>;
    const wanted = [...new Set([...facilities, ...(held ? held.split(' ') : [])])];
    const finish = (next: Answer) => active && setAnswer(next);
    host
      .holding(pluginId, { character, facilities: wanted, rules: ruleIds }, { locale, entries })
      .then(({ holding: terms }): Answer => {
        const isValid = !terms || (holdingAnswerErrors(holding, { holding: terms }).length === 0 && isUsable(terms));
        return { terms: (isValid && terms) || null, hasFailed: !isValid };
      })
      .then(finish, () => finish({ terms: null, hasFailed: true }));
    return () => {
      active = false;
    };
  }, [asked, attempt, character, entries, held, holding, host, isOffered, locale, pluginId]);

  if (!holding) {
    return null;
  }
  const hasFailed = [offered.status, rules.status].includes(OfferStatus.Failed) || (answer?.hasFailed ?? false);
  const status = hasFailed ? OfferStatus.Failed : isOffered && answer ? OfferStatus.Ready : OfferStatus.Loading;
  if (status !== OfferStatus.Failed && !answer?.terms && !hasHolding(character.play)) {
    return null;
  }
  return {
    status,
    holding,
    terms: answer?.terms ?? null,
    retry: () => {
      offered.retry();
      rules.retry();
      setAnswer(null);
      setAttempt((former) => former + 1);
    },
  };
}
