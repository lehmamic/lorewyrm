import type { Entry, Icon, PluginPack, SheetField } from '@lorewyrm/plugin-api';

import { OfferStatus, useOfferedEntries } from '../rule-engine/rule-entries/use-offered-entries';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';

export type Condition = {
  readonly id: string;
  readonly name: string;
  readonly icon: Icon | null;
  readonly highest: number;
};

export type ConditionCatalog = {
  status: OfferStatus;
  offered: readonly Condition[];
  of: (entryId: string) => Condition;
  retry: () => void;
};

export type ActiveCondition = { readonly entryId: string; readonly level: number };

export type HeldCondition = {
  readonly condition: Condition;
  readonly level: number;
  readonly savedId: string;
  readonly otherIds: readonly string[];
};

export function conditionFieldOf(pack: PluginPack): SheetField | undefined {
  return pack.sheet?.sections.flatMap(({ fields }) => fields).find(({ widget }) => widget === 'conditions');
}

export function useConditionCatalog(pack: PluginPack, field: SheetField | undefined): ConditionCatalog {
  const localize = useLocalize();
  const find = useFindEntry(pack);
  const { status, items, retry } = useOfferedEntries(pack, field?.from);
  const valueOf = <T>(values: Readonly<Record<string, T>> | undefined, id: string): T | undefined => {
    const key = values && (id in values ? id : Object.keys(values).find((former) => find(former)?.id === id));
    return key === undefined ? undefined : values?.[key];
  };
  const toCondition = (id: string, entry: Entry | null): Condition => ({
    id,
    name: entry ? localize(entry.name) : id,
    icon: valueOf(field?.icons, id) ?? null,
    highest: valueOf(field?.levels, id) ?? 1,
  });

  return {
    status,
    retry,
    offered: items.map(({ entry }) => toCondition(entry.id, entry)),
    of: (entryId) => {
      const entry = find(entryId);
      return toCondition(entry?.id ?? entryId, entry);
    },
  };
}

export function heldConditions(active: readonly ActiveCondition[], of: ConditionCatalog['of']): HeldCondition[] {
  const saved = new Map<string, ActiveCondition[]>();
  for (const one of active) {
    const { id } = of(one.entryId);
    saved.set(id, [...(saved.get(id) ?? []), one]);
  }

  return [...saved].map(([id, same]) => {
    const { entryId, level } = same.find((one) => one.entryId === id) ?? same[0]!;
    return {
      condition: of(id),
      level,
      savedId: entryId,
      otherIds: same.map((one) => one.entryId).filter((other) => other !== entryId),
    };
  });
}
