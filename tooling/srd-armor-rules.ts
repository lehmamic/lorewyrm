import type { Entry, Roll } from '../src/packages/plugin-api/src/v1/schema-types.ts';

export type ArmorRules = Record<string, unknown[]>;

export function serializeEntries(values: unknown[]): string {
  return `[\n${values.map((value) => JSON.stringify(value)).join(',\n')}\n]\n`;
}

function withWeapon<T extends Roll | NonNullable<Extract<Roll, { type: 'attack' }>['damage']>[number]>(
  roll: T,
  weapon: string,
): T {
  return roll.type === 'damage' ? { ...roll, data: { ...('data' in roll ? roll.data : {}), weapon } } : roll;
}

function withWeaponDamage(roll: Roll, weapon: string): Roll {
  if (roll.type === 'attack' && 'damage' in roll && roll.damage) {
    return { ...roll, damage: roll.damage.map((damage) => withWeapon(damage, weapon)) } as Roll;
  }
  return withWeapon(roll, weapon);
}

export function withArmorRules(entry: Entry, rules: ArmorRules): Entry {
  const armorRules = rules[entry.id];
  return {
    ...entry,
    ...(armorRules ? { data: { ...entry.data, armorRules } } : {}),
    ...(entry.type === 'weapon' && entry.rolls
      ? { rolls: entry.rolls.map((roll) => withWeaponDamage(roll, entry.id)) }
      : {}),
  };
}
