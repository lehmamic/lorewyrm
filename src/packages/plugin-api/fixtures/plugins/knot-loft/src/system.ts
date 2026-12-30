import { definePlugin, type Entry, openChoices, traceEntries } from '@lorewyrm/plugin-api';

export default definePlugin({
  deriveStats(character, host) {
    const grip = character.values.grip ?? 2;
    return {
      values: { level: 1, grip },
      resources: {},
      entries: traceEntries(character, (id) => host.entries.get<Entry>(id)).map(({ id }) => ({ id })),
    };
  },

  describeRolls() {
    return [];
  },

  resolveRoll({ roll }, host) {
    if (roll.type !== 'check') {
      throw new Error(`Unknown roll type ${roll.type}`);
    }
    const { total, dice } = host.dice.roll(roll.dice ?? '1d20');
    return { type: 'check', total, dice, outcome: total >= (roll.difficulty ?? 10) ? 'success' : 'failure' };
  },

  validateStep({ step, character }, host) {
    if (step === 'calling') {
      return character.entries.length > 0
        ? []
        : [{ code: 'missing-entry', message: host.localize({ en: 'Choose a calling.', de: 'Wähle eine Berufung.' }) }];
    }
    if (step !== 'knots') {
      return [];
    }
    return openChoices(character, (id) => host.entries.get<Entry>(id)).flatMap(({ key, choice }) => {
      const { options, entries } = character.choices[key] ?? {};
      return choice.type !== 'pick' || (options ?? entries ?? []).length === choice.count
        ? []
        : [
            {
              code: 'wrong-count',
              choice: key,
              message: host.localize({ en: 'Choose as many as asked.', de: 'Wähle so viele wie verlangt.' }),
            },
          ];
    });
  },
});
