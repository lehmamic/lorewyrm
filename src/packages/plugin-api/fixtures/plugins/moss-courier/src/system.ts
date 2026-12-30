import {
  type CharacterDraft,
  choiceKey,
  definePlugin,
  type Entry,
  type HostApiV1,
  type OpenChoice,
  pickedIds,
  type Shop,
  shopAccount,
  type StepRequest,
  traceEntries,
} from '@lorewyrm/plugin-api';

const heirloom: OpenChoice = {
  key: choiceKey('create', 'heirloom'),
  choice: {
    id: 'heirloom',
    type: 'pick',
    count: 1,
    label: { en: 'Heirloom', de: 'Erbstück' },
    from: { types: ['heirloom'] },
  },
};
const heirloomLevel = 3;
const training: OpenChoice = {
  key: choiceKey('level-up', 'training'),
  choice: { id: 'training', type: 'pick', count: 1, from: { types: ['trick'] } },
};

const finder = (host: HostApiV1) => (id: string) => host.entries.get<Entry>(id);

function startLevelOf({ startLevel = 1 }: CharacterDraft): number {
  return startLevel;
}

function shopOf(character: CharacterDraft): Shop {
  return {
    entries: { types: ['gear'] },
    price: 'cost',
    currencies: [{ key: 'tk', label: { en: 'tk', de: 'Tk' }, value: 1 }],
    budget: [{ currency: 'tk', amount: 10 + 15 * (startLevelOf(character) - 1) }],
  };
}

function offered({ step, character, kept }: StepRequest, host: HostApiV1): OpenChoice[] {
  switch (step) {
    case 'gear':
      return startLevelOf(character) >= heirloomLevel ? [heirloom] : [];
    case 'training':
      return [training];
    case 'growth':
      return traceEntries(character, finder(host))
        .flatMap(({ choices }) => choices)
        .filter(({ key }) => !kept?.choices[key]);
    default:
      return [];
  }
}

export default definePlugin({
  deriveStats(character, host) {
    const level = character.level ?? 1;
    return {
      values: {
        level,
        startLevel: startLevelOf(character),
        tokens: shopAccount(shopOf(character), character, finder(host)).left,
      },
      resources: { stamina: { max: 4 + 3 * level, recharge: 'night' } },
      entries: [
        ...traceEntries(character, finder(host)).map(({ id }) => ({ id })),
        ...(character.choices[heirloom.key]?.entries ?? []).map((id) => ({ id })),
      ],
    };
  },

  resolveRoll({ roll, character }, host) {
    if (roll.type !== 'check') {
      throw new Error(`Unknown roll type ${roll.type}`);
    }
    const rolled = host.dice.roll(roll.dice ?? '1d12');
    const total = rolled.total + (character?.level ?? 1);
    return {
      type: 'check',
      total,
      dice: rolled.dice,
      outcome: total >= (roll.difficulty ?? 8) ? 'success' : 'failure',
    };
  },

  describeRolls: () => [],

  options(request, host) {
    const { step, character } = request;
    if (step !== 'gear' && step !== 'growth') {
      return {};
    }
    return { choices: offered(request, host), ...(step === 'gear' ? { shop: shopOf(character) } : {}) };
  },

  validateStep(request, host) {
    const { step, character } = request;
    if (step === 'guild') {
      return character.entries.some(({ id }) => id.startsWith('moss-courier:guild:'))
        ? []
        : [{ code: 'missing-entry', message: host.localize({ en: 'Choose a guild.', de: 'Wähle eine Gilde.' }) }];
    }
    return offered(request, host)
      .filter(({ key }) => pickedIds(character.choices[key]).length === 0)
      .map(({ key }) => ({
        code: 'missing-choice',
        choice: key,
        message: host.localize({ en: 'Something is still open here.', de: 'Hier ist noch etwas offen.' }),
      }));
  },
});
