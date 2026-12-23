import { useLingui } from '@lingui/react/macro';

import { useMeasures } from '../measures/use-measures';
import { EntryContentKind } from './entry-content-kind';
import type { EntryFact } from './entry-fact';
import { EntryType } from './entry-type';
import { formatModifier } from './format-modifier';
import { type MonsterAbility, type MonsterData, parseMonsterData } from './parse-monster-data';
import { parseSpellData, type SpellData } from './parse-spell-data';
import { splitDescription } from './split-description';

export type EntryContentSource = {
  readonly type: string;
  readonly language?: string;
  readonly description: string | null | undefined;
  readonly data: string | null | undefined;
  readonly facets: readonly { readonly label: string; readonly values: readonly string[] }[];
};

type EntryText = { subtitle: string | null; facts: EntryFact[]; body: string };

export type SpellContent = EntryText & { kind: 'spell'; isConcentration: boolean; isRitual: boolean };
export type MonsterContent = EntryText & { kind: 'monster'; abilities: MonsterAbility[] };
export type EntryContent = SpellContent | MonsterContent | (EntryText & { kind: 'other' });

function facetFacts({ facets }: EntryContentSource): EntryFact[] {
  return facets.map(({ label, values }) => ({ label, value: values.join(', ') }));
}

function present(facts: Array<[string, string | number | null]>): EntryFact[] {
  return facts.flatMap(([label, value]) => (value === null ? [] : [{ label, value: String(value) }]));
}

export function useEntryContent() {
  const { t } = useLingui();
  const measures = useMeasures();

  const monsterFacts = (monster: MonsterData) =>
    present([
      [t`Armor class`, monster.armorClass],
      [t`Initiative`, monster.initiative === null ? null : formatModifier(monster.initiative)],
      [
        t`Hit points`,
        monster.hitPoints !== null && monster.hitDice ? `${monster.hitPoints} (${monster.hitDice})` : monster.hitPoints,
      ],
      [t`Challenge rating`, monster.challengeRating],
      [t`Experience points`, monster.experience],
    ]);
  const spellFacts = (spell: SpellData) =>
    present([
      [t`Casting time`, spell.castingTime],
      [t`Range`, spell.range],
      [t`Components`, spell.components],
      [t`Duration`, spell.duration],
    ]);

  const contentOf = (entry: EntryContentSource): EntryContent => {
    const description = entry.description ?? '';
    const monster = entry.type === EntryType.Monster ? parseMonsterData(entry.data) : null;
    const spell = entry.type === EntryType.Spell ? parseSpellData(entry.data) : null;

    if (monster) {
      const { facts, ...text } = splitDescription(description, { dropTables: monster.abilities.length > 0 });
      return {
        kind: EntryContentKind.Monster,
        ...text,
        facts: facts.length > 0 ? facts : monsterFacts(monster),
        abilities: monster.abilities,
      };
    }
    if (spell) {
      const { facts, ...text } = splitDescription(description, { dropTables: false });
      return {
        kind: EntryContentKind.Spell,
        ...text,
        facts: facts.length > 0 ? facts : [...facetFacts(entry), ...spellFacts(spell)],
        isConcentration: spell.isConcentration,
        isRitual: spell.isRitual,
      };
    }
    return { kind: EntryContentKind.Other, subtitle: null, facts: facetFacts(entry), body: description };
  };

  return (entry: EntryContentSource): EntryContent => {
    const content = contentOf(entry);
    const text = (value: string) => measures.text(value, entry.language);
    return {
      ...content,
      subtitle: content.subtitle && text(content.subtitle),
      facts: content.facts.map(({ label, value }) => ({ label, value: text(value) })),
      body: text(content.body),
    };
  };
}
