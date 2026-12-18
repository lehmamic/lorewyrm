import { useEffect, useState } from 'react';

import type { CharacterDraft, DerivedStats, PluginPack, RollDescription } from '@dm-tool/system-api';

import { useLocale } from '../i18n/locale-provider';
import { usePluginHost } from '../rule-engine/plugin-host-context';

export type CharacterSheetData = {
  stats: DerivedStats;
  rolls: RollDescription[];
  hasFailed: boolean;
};

const emptyStats: DerivedStats = { values: {} };

export function needsRolls(pack: PluginPack): boolean {
  return (pack.sheet?.sections ?? []).some((section) => section.fields.some((field) => field.widget === 'roll'));
}

export function useCharacterSheet(
  pluginId: string,
  character: CharacterDraft,
  withRolls: boolean,
): CharacterSheetData | null {
  const host = usePluginHost();
  const { locale } = useLocale();
  const [data, setData] = useState<CharacterSheetData | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      host.deriveStats(pluginId, character, { locale }),
      withRolls ? host.describeRolls(pluginId, { character }, { locale }) : [],
    ]).then(
      ([stats, rolls]) => active && setData({ stats, rolls, hasFailed: false }),
      () => active && setData({ stats: emptyStats, rolls: [], hasFailed: true }),
    );
    return () => {
      active = false;
    };
  }, [character, host, locale, pluginId, withRolls]);

  return data;
}
