import {
  type CharacterDraft,
  type DamageRoll,
  definePlugin,
  type Entry,
  type HostApiV1,
  type Roll,
  type RollDescription,
} from '@lorewyrm/plugin-api';

type Step = { min: number; max: number; difficulty: number; harm: string };

function tradeOf(character: CharacterDraft, host: HostApiV1) {
  return character.entries.map((owned) => host.entries.get<Entry>(owned.id)).find((entry) => entry?.type === 'trade');
}

function integerOf(value: unknown, fallback: number) {
  return Number.isInteger(value) ? (value as number) : fallback;
}

function describedRoll(roll: Roll | DamageRoll, index: number, host: HostApiV1): RollDescription {
  const dice = 'dice' in roll ? roll.dice : undefined;
  const damage = 'damage' in roll ? roll.damage : undefined;
  return {
    id: roll.id ?? String(index),
    type: roll.type,
    ...(roll.label ? { label: host.localize(roll.label) } : {}),
    ...(dice ? { dice } : {}),
    text: dice ?? roll.type,
    ...(damage ? { damage: damage.map((part, at) => describedRoll(part, at, host)) } : {}),
  };
}

export default definePlugin({
  deriveStats(character, host) {
    const data = tradeOf(character, host)?.data ?? {};
    return {
      values: { quickness: integerOf(data.quickness, 1) },
      resources: { stamina: { max: integerOf(data.stamina, 10) } },
    };
  },

  resolveRoll(request, host) {
    const { total, dice } = host.dice.roll('1d20');
    return { type: request.roll.type, total, dice, outcome: null, tags: [] };
  },

  describeRolls({ rolls = [] }, host) {
    return rolls.map((roll, index) => describedRoll(roll, index, host));
  },

  validateStep({ step, character }, host) {
    return step !== 'trade' || tradeOf(character, host)
      ? []
      : [{ code: 'missing-trade', message: host.localize({ en: 'Choose a trade.', de: 'Wähle einen Beruf.' }) }];
  },

  readStatblock({ data = {} }) {
    return {
      quickness: integerOf(data.quickness, 1),
      stamina: integerOf(data.stamina, 8),
      ...(typeof data.bite === 'string' ? { bite: data.bite } : {}),
    };
  },

  describeStatblock({ data }, host) {
    const quickness = integerOf(data.quickness, 0);
    const stamina = integerOf(data.stamina, 0);
    const label = host.localize({ en: 'Stamina', de: 'Ausdauer' });
    return {
      summary: `${label} ${stamina}`,
      facts: [
        { label, value: String(stamina) },
        { label: host.localize({ en: 'Quickness', de: 'Flinkheit' }), value: String(quickness) },
        ...(typeof data.bite === 'string'
          ? [{ label: host.localize({ en: 'Bite', de: 'Biss' }), value: data.bite }]
          : []),
      ],
      scores: [],
      sections: [],
      values: { quickness, stamina },
    };
  },

  // A snare grows with the highest level of the party, the other hazards stand as they are.
  hazard({ data, rolls = [], party, level }) {
    const steps = (data?.steps ?? []) as Step[];
    const first = steps[0];
    const last = steps.at(-1);
    if (!first || !last) {
      return {};
    }
    const wanted = level ?? Math.max(first.min, ...party.map((member) => member.level));
    const counted = Math.min(Math.max(wanted, first.min), last.max);
    const step = steps.find((candidate) => counted <= candidate.max) ?? last;
    return {
      level: counted,
      levels: steps.map(({ min, max }) => ({ min, max })),
      data: { ...data, difficulty: step.difficulty, harm: step.harm },
      rolls: rolls.map((roll) => (roll.type === 'damage' ? { ...roll, dice: step.harm } : roll)),
    };
  },
});
