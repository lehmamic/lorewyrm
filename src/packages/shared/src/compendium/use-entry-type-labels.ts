import { useLingui } from '@lingui/react/macro';
import { useCallback, useMemo } from 'react';

import type { EntryTypeDefinition } from '@lorewyrm/plugin-api';

import { useLocalize } from '../rule-engine/use-localize';

type TypeLabels = { one: string; many: string };

function humanize(type: string): string {
  const words = type.replaceAll('-', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function useEntryTypeLabels() {
  const { t } = useLingui();
  const localize = useLocalize();
  const labels = useMemo<Record<string, TypeLabels>>(
    () => ({
      spell: { one: t`Spell`, many: t`Spells` },
      monster: { one: t`Monster`, many: t`Monsters` },
      'magic-item': { one: t`Magic item`, many: t`Magic items` },
      item: { one: t`Item`, many: t`Items` },
      weapon: { one: t`Weapon`, many: t`Weapons` },
      armor: { one: t`Armor`, many: t`Armor` },
      rule: { one: t`Rule`, many: t`Rules` },
      feat: { one: t`Feat`, many: t`Feats` },
      class: { one: t`Class`, many: t`Classes` },
      subclass: { one: t`Subclass`, many: t`Subclasses` },
      species: { one: t`Species`, many: t`Species` },
      background: { one: t`Background`, many: t`Backgrounds` },
      feature: { one: t`Feature`, many: t`Features` },
      skill: { one: t`Skill`, many: t`Skills` },
    }),
    [t],
  );
  // Why: the definition is required, so a surface that forgets the plugin's name does not compile.
  const typeLabel = useCallback(
    (type: string, definition: EntryTypeDefinition | null) =>
      definition ? localize(definition.name) : (labels[type]?.one ?? humanize(type)),
    [labels, localize],
  );
  const typePluralLabel = useCallback(
    (type: string, definition: EntryTypeDefinition | null) =>
      definition ? localize(definition.plural) : (labels[type]?.many ?? humanize(type)),
    [labels, localize],
  );

  return { typeLabel, typePluralLabel };
}
