import { useEffect, useState } from 'react';

import type { CharacterDraft, DerivedStats, RollDescription, SheetField, SheetSection } from '@lorewyrm/plugin-api';

import { useLocale } from '../i18n/locale-provider';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';

export type CharacterSheetData = {
  stats: DerivedStats;
  rolls: RollDescription[];
  hasFailed: boolean;
  // What it was derived from, a changed draft shows the former sheet until its own is there.
  character?: CharacterDraft;
};

const emptyStats: DerivedStats = { values: {} };

const widgetsWithRolls: readonly SheetField['widget'][] = ['roll', 'attacks', 'ability', 'actions'];

export function needsRolls(sections: readonly SheetSection[]): boolean {
  return sections.some((section) =>
    section.fields.some(
      ({ widget, roll, rolls, table }) =>
        widgetsWithRolls.includes(widget) ||
        (widget === 'entries' && table === true) ||
        roll !== undefined ||
        rolls !== undefined,
    ),
  );
}

export function useCharacterSheet(
  pluginId: string,
  character: CharacterDraft | null,
  withRolls: boolean,
  stored: CharacterSheetData | null = null,
): CharacterSheetData | null {
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;
  const [data, setData] = useState<CharacterSheetData | null>(null);

  useEffect(() => {
    if (stored || !character) {
      return;
    }
    let active = true;
    Promise.all([
      host.deriveStats(pluginId, character, { locale, entries }),
      withRolls ? host.describeRolls(pluginId, { character }, { locale, entries }) : [],
    ]).then(
      ([stats, rolls]) => active && setData({ stats, rolls, hasFailed: false, character }),
      () => active && setData({ stats: emptyStats, rolls: [], hasFailed: true, character }),
    );
    return () => {
      active = false;
    };
  }, [character, entries, host, locale, pluginId, stored, withRolls]);

  return stored ?? (character && data);
}
