import type { LocalizedText, PluginPack, SheetField } from '@lorewyrm/plugin-api';

import { type BindSource, bindValue, boundKey, boundNumber } from '../character-sheet/bind-value';
import { type HitPoints, hitPointsOf } from '../character-sheet/hit-points';
import { coreSections } from '../character-sheet/preview-sections';
import { numberText } from '../character-sheet/signed';
import type { Localize } from '../rule-engine/use-localize';

export type CoreValue = { key: string; label: string; value: string };

export type CharacterCoreValues = { hitPoints: (HitPoints & { label: string })[]; values: CoreValue[] };

type CoreField = {
  field: SheetField;
  key: string;
  label: LocalizedText;
  abbreviation: LocalizedText | undefined;
  isHitPoints: boolean;
};

type Fact = { readonly label: string; readonly value: string };

const valueWidgets: readonly SheetField['widget'][] = ['number', 'stat', 'resource'];

function coreFields(pack: PluginPack): CoreField[] {
  const fields = coreSections(pack)
    .flatMap((section) => section.fields)
    .flatMap((field): CoreField[] => {
      const isHitPoints = field.widget === 'hit-points';
      if (!isHitPoints && !valueWidgets.includes(field.widget)) {
        return [];
      }
      const key = boundKey(field.bind);
      const definition = pack.values?.[key];
      const label = field.label ?? definition?.label ?? { en: key };
      return [{ field, key, label, abbreviation: definition?.abbreviation, isHitPoints }];
    });

  return [...fields.filter(({ isHitPoints }) => isHitPoints), ...fields.filter(({ isHitPoints }) => !isHitPoints)];
}

export function characterCoreValues(pack: PluginPack, source: BindSource, localize: Localize): CharacterCoreValues {
  const hitPoints: CharacterCoreValues['hitPoints'] = [];
  const values: CoreValue[] = [];

  for (const { field, key, label, isHitPoints } of coreFields(pack)) {
    if (isHitPoints) {
      const max = boundNumber(field.bind, source);
      if (max !== null) {
        hitPoints.push({ ...hitPointsOf(key, max, source.character.play), label: localize(label) });
      }
      continue;
    }
    const bound = bindValue(field.bind, source);
    const value = bound?.kind === 'text' ? localize(bound.text) : bound?.kind === 'value' ? bound.value : null;
    if (value !== null && !(field.hideEmpty && (value === 0 || value === ''))) {
      values.push({ key, label: localize(label), value: numberText(field, value) });
    }
  }

  return { hitPoints, values };
}

const withPlainSpaces = (text: string) => text.replaceAll(/\s+/g, ' ');
const normalized = (text: string) => withPlainSpaces(text).trim().toLowerCase();
const leadingNumber = /^[+\-−–]?\d+(?=\s*(?:$|[(,;]))/u;
const escaped = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);

function factValue(facts: readonly Fact[], { label, abbreviation }: CoreField): string | null {
  const labels = Object.values(label).map(withPlainSpaces);
  const names = new Set([...labels, ...Object.values(abbreviation ?? {})].map(normalized));
  const named = facts.find((fact) => names.has(normalized(fact.label)))?.value.trim();
  if (named) {
    return leadingNumber.exec(named)?.[0] ?? named;
  }

  const inside = new RegExp(String.raw`(?<!\p{L})(?:${labels.map(escaped).join('|')}):?\s+([+\-−–]?\d+)(?!\d)`, 'iu');
  return facts.flatMap(({ value }) => inside.exec(withPlainSpaces(value))?.[1] ?? [])[0] ?? null;
}

export function statblockCoreValues(
  pack: PluginPack,
  { facts, values }: { facts: readonly Fact[]; values?: Readonly<Record<string, number>> },
  localize: Localize,
): CoreValue[] {
  return coreFields(pack).flatMap((core) => {
    const own = values?.[core.key];
    const value = own === undefined ? factValue(facts, core) : numberText(core.field, own);
    return value === null ? [] : [{ key: core.key, label: localize(core.label), value }];
  });
}
