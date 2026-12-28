import type { PluginPack } from '@lorewyrm/plugin-api';

import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';
import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { useFindEntry } from '../rule-engine/use-find-entry';
import { useLocalize } from '../rule-engine/use-localize';

const none: readonly string[] = [];

// The name of an entry as this character may read it, undefined while it is locked or unknown.
export function useEntryName(pack: PluginPack, entryId: string | undefined): string | undefined {
  const find = useFindEntry(pack);
  const localize = useLocalize();
  const isOpen = useRuleEntries()?.find(entryId ?? '')?.isOpen ?? true;
  useLoadRuleEntries(entryId ? [entryId] : none);
  const entry = entryId ? find(entryId) : null;
  return entry && isOpen ? localize(entry.name) : undefined;
}
