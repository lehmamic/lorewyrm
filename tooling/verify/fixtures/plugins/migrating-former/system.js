definePlugin({
  deriveStats: (character) => ({ values: character.values }),
  resolveRoll: () => null,
  describeRolls: () => [],
  describeStatblock: () => ({ summary: '', facts: [], scores: [], sections: [], values: {} }),
});
