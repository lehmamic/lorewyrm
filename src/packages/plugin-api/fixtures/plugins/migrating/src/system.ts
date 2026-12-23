import { type CharacterDraft, definePlugin, type Entry, type HostApiV1 } from '@lorewyrm/plugin-api';

type Integers = Record<string, number>;

function rename(values: Integers, from: string, to: string): Integers {
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [key === from ? to : key, value]));
}

function bonusOf(character: CharacterDraft, host: HostApiV1): number {
  return character.entries.reduce((total, { id }) => {
    const entry = host.entries.get<Entry>(id);
    if (!entry) {
      throw new Error(`Unknown entry ${id}`);
    }
    return total + Number(entry.data?.bonus ?? 0);
  }, 0);
}

export default definePlugin({
  deriveStats(character, host) {
    const strength = character.values.strength;
    if (strength === undefined) {
      throw new Error('The character has no strength.');
    }
    return {
      values: { strength: strength + bonusOf(character, host) },
      resources: { health: { max: strength } },
    };
  },

  resolveRoll: ({ roll }) => ({ type: roll.type, total: 1, dice: [], outcome: null }),

  describeRolls: () => [],

  migrate(character, _fromVersion, host) {
    if (character.data?.unmigratable === true) {
      throw new Error('This character cannot be migrated.');
    }
    const { play } = character;
    return {
      ...character,
      values: rename(character.values, 'might', 'strength'),
      data: { ...character.data, origins: bonusOf(character, host) },
      ...(play
        ? {
            play: {
              ...play,
              ...(play.overrides ? { overrides: rename(play.overrides, 'might', 'strength') } : {}),
              ...(play.used ? { used: rename(play.used, 'wounds', 'health') } : {}),
            },
          }
        : {}),
    };
  },

  describeStatblock: ({ data }) => ({
    summary: `Health ${Number(data.health ?? 0)}`,
    facts: [],
    scores: [],
    sections: [],
    values: {},
  }),

  migrateStatblock({ toughness, ...data }) {
    return toughness === undefined ? data : { ...data, health: toughness };
  },
});
