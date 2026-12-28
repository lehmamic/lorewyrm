import {
  type CharacterDraft,
  definePlugin,
  type Entry,
  type HostApiV1,
  type LocalizedText,
} from '@lorewyrm/plugin-api';

type KinData = { size: LocalizedText };

const tide = 'create#tide';

function isPicked(choices: CharacterDraft['choices']): boolean {
  return (choices[tide]?.options?.length ?? 0) > 0;
}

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

  validateStep({ step, character, kept }, host) {
    if (step === 'kin' && !character.entries.some(({ id }) => id.startsWith('salt-ledger:kin:'))) {
      return [{ code: 'missing-entry', message: host.localize({ en: 'Choose a kin.', de: 'Wähle ein Volk.' }) }];
    }
    // A finished character that never had a tide stays valid without one.
    const hadTide = !kept || isPicked(kept.choices);
    return step === 'person' && !isPicked(character.choices) && hadTide
      ? [
          {
            code: 'missing-choice',
            choice: tide,
            message: host.localize({ en: 'Choose a birth tide.', de: 'Wähle eine Geburtstide.' }),
          },
        ]
      : [];
  },
});
