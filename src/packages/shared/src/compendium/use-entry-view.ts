import { useLingui } from '@lingui/react/macro';

import type { EntryView } from '@lorewyrm/plugin-api';

import { useLocalize } from '../rule-engine/use-localize';
import { EntryType } from './entry-type';
import { formatModifier } from './format-modifier';
import { isJsonObject } from './parse-json';
import { readMonsterData } from './parse-monster-data';
import { readSpellData } from './parse-spell-data';
import { type EntryViewValues, readEntryView, type ViewBadge, type ViewFact } from './read-entry-view';

type FallbackFact = Omit<ViewFact, 'value'> & { value: string | number | null };

function present(facts: readonly FallbackFact[]): ViewFact[] {
  return facts.flatMap((fact) => (fact.value === null ? [] : [{ ...fact, value: String(fact.value) }]));
}

function isEmpty({ subtitle, facts, badges, scores }: EntryViewValues): boolean {
  return subtitle === null && facts.length === 0 && badges.length === 0 && scores.length === 0;
}

export function useEntryView() {
  const { t } = useLingui();
  const localize = useLocalize();

  const spellValues = (data: unknown): EntryViewValues | null => {
    const spell = readSpellData(data);
    if (!spell) {
      return null;
    }
    const badges: Array<ViewBadge & { isShown: boolean }> = [
      { id: 'concentration', label: t`Concentration`, isShown: spell.isConcentration },
      { id: 'ritual', label: t`Ritual`, isShown: spell.isRitual },
      { id: 'material', label: t`Material component`, isShown: spell.hasMaterial, isListOnly: true },
    ];
    return {
      isStatblock: false,
      subtitle: null,
      facts: present([
        { id: 'level', label: t`Level`, value: spell.level, isListOnly: true },
        { id: 'castingTime', label: t`Casting time`, value: spell.castingTime },
        { id: 'range', label: t`Range`, value: spell.range },
        { id: 'components', label: t`Components`, value: spell.components, isTermList: true },
        { id: 'duration', label: t`Duration`, value: spell.duration },
      ]),
      badges: badges.filter(({ isShown }) => isShown).map(({ id, label, isListOnly }) => ({ id, label, isListOnly })),
      scores: [],
    };
  };

  const monsterValues = (data: unknown): EntryViewValues | null => {
    const monster = readMonsterData(data);
    if (!monster) {
      return null;
    }
    const { hitPoints, hitDice, initiative } = monster;
    return {
      isStatblock: true,
      subtitle: null,
      facts: present([
        { id: 'armorClass', label: t`Armor class`, value: monster.armorClass },
        { id: 'initiative', label: t`Initiative`, value: initiative === null ? null : formatModifier(initiative) },
        {
          id: 'hitPoints',
          label: t`Hit points`,
          value: hitPoints !== null && hitDice ? `${hitPoints} (${hitDice})` : hitPoints,
        },
        { id: 'challengeRating', label: t`Challenge rating`, value: monster.challengeRating },
        { id: 'experience', label: t`Experience points`, value: monster.experience },
      ]),
      badges: [],
      scores: monster.abilities,
    };
  };

  return (type: string, view: EntryView | null | undefined, data: unknown): EntryViewValues | null => {
    if (view) {
      const values = isJsonObject(data) ? readEntryView(view, data, localize) : null;
      return values && !isEmpty(values) ? values : null;
    }
    switch (type) {
      case EntryType.Spell:
        return spellValues(data);
      case EntryType.Monster:
        return monsterValues(data);
      default:
        return null;
    }
  };
}
