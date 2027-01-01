import {
  type AdditionEntryTerms,
  type AdditionTermsRequest,
  type AdditionWay,
  type CharacterDraft,
  type ChoiceState,
  definePlugin,
  type Entry,
  type HostApiV1,
  openChoices,
  type OptionLimit,
  type StepOptions,
  type StepRequest,
  traceEntries,
} from '@lorewyrm/plugin-api';

const rareTongues = ['reed-ferry:tongue:heron-call', 'reed-ferry:tongue:eel-murmur', 'reed-ferry:tongue:drowned-court'];
const learnedKey = 'level-up#learned';
const rivalTongues = ['reed-ferry:tongue:marsh-cant', 'reed-ferry:tongue:bargee-talk'];

function say(host: HostApiV1, en: string, de: string): string {
  return host.localize({ en, de });
}

// Tongues of a content pack count too, so none is named here
function demandingTongues({ offered, character }: StepRequest, key: string, host: HostApiV1): OptionLimit[] {
  const reach = reachOf(character, host);
  return (offered?.[key] ?? []).flatMap((id) => {
    const needed = host.entries.get<Entry>(id)?.data?.reach;
    return typeof needed === 'number' && needed > reach
      ? [
          {
            options: [id],
            max: 0,
            reason: say(host, `This tongue needs a reach of ${needed}.`, `Diese Sprache braucht Reichweite ${needed}.`),
          },
        ]
      : [];
  });
}

function tongueState(request: StepRequest, key: string, host: HostApiV1): ChoiceState {
  const { ruleOptions } = request;
  const permission: OptionLimit[] = ruleOptions?.['rare-tongues']
    ? []
    : [
        {
          options: rareTongues,
          max: 0,
          sparesKept: true,
          reason: say(
            host,
            'Rare tongues need the permission of the game master.',
            'Seltene Sprachen brauchen die Erlaubnis der Spielleitung.',
          ),
        },
      ];
  return {
    limits: [
      ...permission,
      {
        options: rivalTongues,
        max: 1,
        reason: say(
          host,
          'Marsh folk and bargees never share a fire: learn only one of their tongues.',
          'Marschvolk und Kahnleute teilen nie ein Feuer: Lerne nur eine ihrer Sprachen.',
        ),
      },
      ...demandingTongues(request, key, host),
    ],
  };
}

function reachOf(character: CharacterDraft, host: HostApiV1): number {
  return traceEntries(character, (id) => host.entries.get<Entry>(id))
    .flatMap(({ grants }) => grants)
    .reduce(
      (reach, grant) => (grant.type === 'value' && grant.target === 'reach' ? reach + grant.amount : reach),
      character.values.reach ?? 1,
    );
}

const netCrew = 'reed-ferry:crew:net';

function sheetHolding(character: CharacterDraft, tune: string): string | undefined {
  return Object.entries(character.play?.inventory ?? {}).find(
    ([, item]) => 'holds' in item && item.holds === tune,
  )?.[0];
}

// A tune sheet needs a roll, a river elder teaches the same tune without one
function tuneTerms(character: CharacterDraft, tune: string, level: number, host: HostApiV1): AdditionEntryTerms {
  if (level > (character.level ?? 1)) {
    return { locked: say(host, `Needs level ${level}.`, `Braucht Stufe ${level}.`) };
  }
  const sheet = sheetHolding(character, tune);
  const fromSheet: AdditionWay[] = sheet
    ? [
        {
          id: 'sheet',
          label: say(host, 'From a tune sheet', 'Von einem Notenblatt'),
          cost: { amount: 4 * level, currency: 'shells' },
          days: level,
          consumes: sheet,
          roll: { label: say(host, 'Reach check', 'Reichweitenprobe'), target: 8 + 2 * level, loses: ['item'] },
        },
      ]
    : [];
  return {
    ways: [
      ...fromSheet,
      {
        id: 'elder',
        label: say(host, 'From a river elder', 'Von einer Flussältesten'),
        cost: { amount: 15 * level, currency: 'shells' },
        days: 3 * level,
      },
    ],
  };
}

function additionTerms({ character, kind, entries }: AdditionTermsRequest, host: HostApiV1) {
  if (kind !== 'tune' || !character.entries.some(({ id }) => id === netCrew)) {
    return { offered: false };
  }
  return {
    offered: true,
    entries: Object.fromEntries(
      entries.flatMap((tune) => {
        const level = host.entries.get<Entry>(tune)?.data?.level;
        return typeof level === 'number' ? [[tune, tuneTerms(character, tune, level, host)]] : [];
      }),
    ),
  };
}

export default definePlugin({
  additionTerms,

  deriveStats(character, host) {
    return { values: { ...character.values, reach: reachOf(character, host) } };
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

  options(request, host): StepOptions {
    const offered = openChoices(request.character, (id) => host.entries.get<Entry>(id)).filter(
      ({ choice }) => choice.id !== 'river-lore' || request.ruleOptions?.['river-lore'],
    );
    if (request.step === 'tongues') {
      return {
        choices: offered,
        states: Object.fromEntries(
          offered
            .filter(({ choice }) => choice.id === 'tongues')
            .map(({ key }) => [key, tongueState(request, key, host)]),
        ),
      };
    }
    return request.step === 'learn' ? { states: { [learnedKey]: tongueState(request, learnedKey, host) } } : {};
  },

  validateStep({ step, character }, host) {
    return step !== 'crew' || character.entries.some(({ id }) => id.startsWith('reed-ferry:crew:'))
      ? []
      : [{ code: 'missing-entry', message: say(host, 'Choose a crew.', 'Wähle eine Mannschaft.') }];
  },

  migrate({ additions: _, ...character }) {
    return character;
  },
});
