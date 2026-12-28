definePlugin({
  deriveStats: () => ({
    values: {},
    actions: [{ id: 'cast-off', label: { en: 'Cast off', de: 'Ablegen' } }],
  }),
  resolveRoll: () => null,
  describeRolls: () => [],
});
