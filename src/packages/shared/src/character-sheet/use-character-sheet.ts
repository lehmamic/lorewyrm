import { useEffect, useState } from 'react';

import type { CharacterDraft, DerivedStats, RollDescription, SheetSection } from '@dm-tool/system-api';

import { useLocale } from '../i18n/locale-provider';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';

export type CharacterSheetData = {
  stats: DerivedStats;
  rolls: RollDescription[];
  hasFailed: boolean;
};

const emptyStats: DerivedStats = { values: {} };

export function needsRolls(sections: readonly SheetSection[]): boolean {
  return sections.some((section) =>
    section.fields.some((field) => field.widget === 'roll' || field.widget === 'attacks'),
  );
}

export function useCharacterSheet(
  pluginId: string,
  character: CharacterDraft,
  withRolls: boolean,
  stored: CharacterSheetData | null = null,
): CharacterSheetData | null {
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;
  const [data, setData] = useState<CharacterSheetData | null>(null);

  useEffect(() => {
    if (stored) {
      return;
    }
    let active = true;
    Promise.all([
      host.deriveStats(pluginId, character, { locale, entries }),
      withRolls ? host.describeRolls(pluginId, { character }, { locale, entries }) : [],
    ]).then(
      ([stats, rolls]) => active && setData({ stats, rolls, hasFailed: false }),
      () => active && setData({ stats: emptyStats, rolls: [], hasFailed: true }),
    );
    return () => {
      active = false;
    };
  }, [character, entries, host, locale, pluginId, stored, withRolls]);

  return stored ?? data;
}
