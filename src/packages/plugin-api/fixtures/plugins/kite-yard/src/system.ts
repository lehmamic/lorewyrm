import {
  type CharacterDraft,
  type Choice,
  type ChoiceState,
  definePlugin,
  type Entry,
  type HostApiV1,
  type OpenChoice,
  openChoices,
  type StepIssue,
  type StepOptions,
  type ValueKey,
} from '@lorewyrm/plugin-api';

const targets: ValueKey[] = ['brawn', 'deft', 'grit', 'wits', 'heart', 'flair'];
const numbers = [11, 10, 9, 8, 7, 6];
const costs = [0, 1, 2, 3, 4, 6, 8];
const budget = 18;
const maximum = 12;

// The order a calling takes its values in, the first two are the ones that matter most. A drifter has none.
const priorities: Partial<Record<string, ValueKey[]>> = {
  'kite-yard:calling:rigger': ['brawn', 'grit', 'deft', 'heart', 'wits', 'flair'],
  'kite-yard:calling:mapper': ['wits', 'heart', 'flair', 'deft', 'grit', 'brawn'],
};
const trades: Partial<Record<string, string>> = {
  'kite-yard:calling:rigger': 'knots',
  'kite-yard:calling:mapper': 'charts',
};

function say(host: HostApiV1, en: string, de: string): string {
  return host.localize({ en, de });
}

function ownedOf(character: CharacterDraft, type: string): string | undefined {
  return character.entries.find(({ id }) => id.startsWith(`kite-yard:${type}:`))?.id;
}

const methodOf = (character: CharacterDraft) => character.choices['create#method']?.options?.[0];

const choiceOfMethod: Record<string, Choice> = {
  set: {
    id: 'set',
    type: 'assign',
    mode: 'set',
    label: { en: 'Fixed numbers', de: 'Feste Zahlen' },
    targets,
    patterns: [numbers],
  },
  points: {
    id: 'points',
    type: 'budget',
    label: { en: 'Points', de: 'Punkte' },
    budget,
    items: targets.map((target) => ({ target, min: 6, costs })),
  },
  dice: {
    id: 'dice',
    type: 'roll',
    label: { en: 'Dice', de: 'Würfel' },
    dice: '2d6',
    targets,
    arrange: 'free',
  },
};

const method: Choice = {
  id: 'method',
  type: 'pick',
  label: { en: 'Method', de: 'Methode' },
  count: 1,
  options: [
    ['set', 'Fixed numbers', 'Feste Zahlen'],
    ['points', 'Points', 'Punkte'],
    ['dice', 'Dice', 'Würfel'],
  ].map(([id, en, de]) => ({
    id: id!,
    label: { en: en!, de: de! },
    grants: [{ type: 'choice' as const, choice: choiceOfMethod[id!]! }],
  })),
};

const trade: Choice = {
  id: 'trade',
  type: 'pick',
  label: { en: 'Trade', de: 'Handwerk' },
  count: 1,
  options: [
    { id: 'knots', label: { en: 'Knots', de: 'Knoten' } },
    { id: 'charts', label: { en: 'Charts', de: 'Karten' } },
    { id: 'songs', label: { en: 'Songs', de: 'Lieder' } },
  ],
};

function bonusOf(character: CharacterDraft, host: HostApiV1): OpenChoice[] {
  return openChoices(character, (id) => host.entries.get<Entry>(id)).filter(({ choice }) => choice.id === 'gift');
}

// The score without the bonus of the origin.
function baseOf(character: CharacterDraft, target: ValueKey): number | undefined {
  switch (methodOf(character)) {
    case 'set':
      return character.choices['create#set']?.assign?.[target];
    case 'points':
      return character.values[target] ?? 6;
    default:
      return character.values[target];
  }
}

function scoresOf(character: CharacterDraft, host: HostApiV1): Record<string, number> {
  const bonuses = bonusOf(character, host).map(({ key }) => character.choices[key]?.assign ?? {});
  return Object.fromEntries(
    targets.flatMap((target) => {
      const base = baseOf(character, target);
      return base === undefined
        ? []
        : [[target, bonuses.reduce((sum, bonus) => sum + (bonus[target] ?? 0), base)] as const];
    }),
  );
}

function recommendations(order: ValueKey[]): ChoiceState['options'] {
  return Object.fromEntries(order.slice(0, 2).map((target) => [target, { recommended: true }]));
}

// The highest numbers for what matters most.
function arranged(order: ValueKey[], values: number[]): Record<string, number> {
  const sorted = [...values].sort((a, b) => b - a);
  return Object.fromEntries(order.map((target, index) => [target, sorted[index]!]));
}

function valueStates(character: CharacterDraft, host: HostApiV1): NonNullable<StepOptions['states']> {
  const calling = ownedOf(character, 'calling');
  const order = priorities[calling ?? ''];
  if (!order) {
    return {};
  }
  const from = calling!;
  const rolls = character.choices['create#dice']?.rolls;
  const spend = { [order[0]!]: 6, [order[1]!]: 4, [order[2]!]: 4, [order[3]!]: 4 };
  const marked = recommendations(order);
  return {
    'create#set': {
      suggestion: { selection: { assign: arranged(order, numbers) }, from },
      options: marked,
    },
    'create#points': { suggestion: { selection: { spend }, from }, options: marked },
    'create#dice': {
      ...(rolls && { suggestion: { selection: { rolls, assign: arranged(order, rolls) }, from } }),
      options: marked,
    },
    ...Object.fromEntries(
      bonusOf(character, host).map(({ key, choice }) => {
        const allowed = choice.type === 'assign' ? order.filter((target) => choice.targets.includes(target)) : [];
        // The larger bonus on the second, the first number is too high for it.
        const assign = { [allowed[1]!]: 2, [allowed[0]!]: 1 };
        return [key, { suggestion: { selection: { assign }, from } }];
      }),
    ),
  };
}

function valueIssues(character: CharacterDraft, host: HostApiV1): StepIssue[] {
  const chosen = methodOf(character);
  if (!chosen) {
    return [
      {
        code: 'missing-method',
        choice: 'create#method',
        message: say(host, 'Choose a method.', 'Wähle eine Methode.'),
      },
    ];
  }
  const issues: StepIssue[] = [];
  if (targets.some((target) => baseOf(character, target) === undefined)) {
    issues.push({
      code: 'missing-values',
      choice: `create#${chosen}`,
      message: say(host, 'Give every value a number.', 'Gib jedem Wert eine Zahl.'),
    });
  }
  for (const { key } of bonusOf(character, host)) {
    const given = Object.values(character.choices[key]?.assign ?? {}).reduce((sum, value) => sum + value, 0);
    if (given !== 3) {
      issues.push({
        code: 'missing-bonus',
        choice: key,
        message: say(host, 'Hand out your upbringing.', 'Verteile deine Erziehung.'),
      });
    }
  }
  if (Object.values(scoresOf(character, host)).some((score) => score > maximum)) {
    issues.push({
      code: 'above-maximum',
      choice: `create#${chosen}`,
      message: say(host, `No value goes above ${maximum}.`, `Kein Wert geht über ${maximum}.`),
    });
  }
  return issues;
}

export default definePlugin({
  deriveStats(character, host) {
    const scores = scoresOf(character, host);
    return {
      values: {
        ...character.values,
        ...scores,
        ...Object.fromEntries(
          Object.entries(scores).map(([target, score]) => [`${target}Modifier`, Math.floor((score - 8) / 2)]),
        ),
      },
    };
  },

  resolveRoll(request, host) {
    const roll = request.roll;
    if (roll.type !== 'check') {
      throw new Error(`Unknown roll type ${roll.type}`);
    }
    const rolled = host.dice.roll(roll.dice ?? '2d6');
    const total = rolled.total + (request.character?.values[`${roll.stat}Modifier`] ?? 0);
    return {
      type: 'check',
      total,
      dice: rolled.dice,
      outcome: total >= (roll.difficulty ?? 8) ? 'success' : 'failure',
    };
  },

  describeRolls: () => [],

  options(request, host): StepOptions {
    const { character, step } = request;
    if (step === 'trade') {
      const calling = ownedOf(character, 'calling');
      const suggested = trades[calling ?? ''];
      return {
        choices: [{ key: 'create#trade', choice: trade }],
        states: suggested
          ? {
              'create#trade': {
                suggestion: { selection: { options: [suggested] }, from: calling },
                options: { [suggested]: { recommended: true } },
              },
            }
          : {},
      };
    }
    if (step !== 'values') {
      return {};
    }
    const chosen = methodOf(character);
    return {
      choices: [
        { key: 'create#method', choice: method },
        ...(chosen ? [{ key: `create#${chosen}`, choice: choiceOfMethod[chosen]! }] : []),
        ...bonusOf(character, host),
      ],
      states: valueStates(character, host),
    };
  },

  validateStep({ step, character }, host) {
    if (step === 'calling' && !ownedOf(character, 'calling')) {
      return [{ code: 'missing-entry', message: say(host, 'Choose a calling.', 'Wähle eine Berufung.') }];
    }
    if (step === 'origin' && !ownedOf(character, 'origin')) {
      return [{ code: 'missing-entry', message: say(host, 'Choose an origin.', 'Wähle eine Herkunft.') }];
    }
    return step === 'values' ? valueIssues(character, host) : [];
  },
});
