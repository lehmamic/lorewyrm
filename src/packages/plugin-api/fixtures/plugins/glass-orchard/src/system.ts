import { definePlugin, type RollResult } from '@lorewyrm/plugin-api';

export default definePlugin({
  deriveStats(character) {
    return { values: { charms: character.entries.length } };
  },

  resolveRoll(request, host): RollResult {
    const value = host.random.int(6);
    return {
      type: request.roll.type,
      total: value,
      dice: [{ sides: 6, value, kept: true }],
      outcome: null,
      tags: [],
    };
  },
});
