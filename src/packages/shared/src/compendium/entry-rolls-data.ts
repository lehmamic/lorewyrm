import type { Roll } from '@lorewyrm/plugin-api';

import type { Circumstance } from '../character-sheet/roll-circumstance';
import { isJsonObject, parseJson } from './parse-json';

export type EntryRoll = {
  key: string;
  label: string | null;
  type: string;
  text: string;
  dice: string | null;
  circumstance: Circumstance | null;
  request: Roll | null;
  damage: EntryRoll[];
};

export type RollTexts = {
  readonly type: string;
  readonly label?: string | null;
  readonly dice?: string | null;
  readonly text: string;
  readonly circumstance?: Circumstance | null;
  readonly damage?: readonly RollTexts[];
};

function isRoll(value: unknown): value is Roll {
  return isJsonObject(value) && typeof value.type === 'string';
}

export function parseRolls(json: string | null | undefined): Roll[] {
  const rolls = parseJson(json);

  return Array.isArray(rolls) ? rolls.filter(isRoll) : [];
}

function damageOf(roll: Roll | undefined): Roll[] {
  return roll && 'damage' in roll && Array.isArray(roll.damage) ? (roll.damage as Roll[]).filter(isRoll) : [];
}

function localize(value: unknown, locale: string): string | null {
  if (!isJsonObject(value)) {
    return null;
  }

  const text = value[locale] ?? value.en ?? Object.values(value)[0];
  return typeof text === 'string' ? text : null;
}

export function resolvedEntryRolls(resolved: readonly RollTexts[], raw: readonly Roll[], prefix = ''): EntryRoll[] {
  const aligned = resolved.length === raw.length;

  return resolved.map((roll, index) => {
    const request = aligned ? (raw[index] ?? null) : null;

    return {
      key: `${prefix}${index}`,
      label: roll.label ?? null,
      type: roll.type,
      text: roll.text,
      dice: roll.dice ?? null,
      circumstance: roll.circumstance ?? null,
      request,
      damage: resolvedEntryRolls(roll.damage ?? [], damageOf(request ?? undefined), `${prefix}${index}-`),
    };
  });
}

export function rawEntryRolls(raw: readonly Roll[], locale: string, prefix = ''): EntryRoll[] {
  return raw.map((roll, index) => {
    const dice = 'dice' in roll && typeof roll.dice === 'string' ? roll.dice : null;

    return {
      key: `${prefix}${index}`,
      label: localize('label' in roll ? roll.label : null, locale),
      type: roll.type,
      text: dice ?? roll.type,
      dice,
      circumstance: null,
      request: roll,
      damage: rawEntryRolls(damageOf(roll), locale, `${prefix}${index}-`),
    };
  });
}
