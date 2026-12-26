import {
  type CharacterDraft,
  definePlugin,
  type Entry,
  type HostApiV1,
  type LocalizedText,
} from '@lorewyrm/plugin-api';

type KinData = { size: LocalizedText };

function sizeOf(character: CharacterDraft, host: HostApiV1): LocalizedText | undefined {
  const kin = character.entries.map(({ id }) => host.entries.get<Entry>(id)).find((entry) => entry?.type === 'kin');
  return (kin?.data as KinData | undefined)?.size;
}

export default definePlugin({
  deriveStats(character, host) {
    const size = sizeOf(character, host);
    return { values: { ...character.values }, texts: { ...(size ? { size } : {}) } };
  },

  resolveRoll(request, host) {
    const roll = request.roll;
    if (roll.type !== 'check') {
      throw new Error(`Unknown roll type ${roll.type}`);
    }
    const rolled = host.dice.roll(roll.dice ?? '1d12');
    const total = rolled.total + (request.character?.values[roll.stat] ?? 0);
    return {
      type: 'check',
      total,
      dice: rolled.dice,
      outcome: total >= (roll.difficulty ?? 8) ? 'success' : 'failure',
    };
  },

  describeRolls: () => [],

  validateStep({ step, character }, host) {
    return step !== 'kin' || character.entries.some(({ id }) => id.startsWith('salt-ledger:kin:'))
      ? []
      : [{ code: 'missing-entry', message: host.localize({ en: 'Choose a kin.', de: 'Wähle ein Volk.' }) }];
  },
});
