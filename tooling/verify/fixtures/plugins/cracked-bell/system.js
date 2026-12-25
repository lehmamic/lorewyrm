const text = (en, de) => ({ en, de });

const descend = (depth) => (depth === 0 ? 0 : descend(depth - 1) + 1);

const chimes = {
  long: () => {
    let strokes = 0;
    for (let stroke = 0; stroke < 6_000_000; stroke += 1) {
      strokes += 1;
    }
    return strokes;
  },
  heavy: () => Array.from({ length: 64 }, () => 'x'.repeat(1_000_000)).length,
  deep: () => descend(1_000),
  endless: () => {
    for (;;) {
      // rings on
    }
  },
};

definePlugin({
  deriveStats: () => ({
    values: {},
    actions: [{ id: 'ring', label: text('Ring the bell', 'Glocke läuten') }],
  }),
  resolveRoll: () => null,
  describeRolls: ({ character }) => {
    if (character.values.strokes > 0) {
      chimes.deep();
    }
    return [];
  },
  validateStep: ({ character }) => {
    chimes[character.choices['create#chime']?.options?.[0]]?.();
    return [];
  },
});
