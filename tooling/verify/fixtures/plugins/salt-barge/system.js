definePlugin({
  // The uses and actions of a character come from the data of its entries, so a content pack brings them.
  deriveStats: ({ entries }) => {
    const data = entries.map(({ id }) => host.entries.get(id)?.data ?? {});
    return {
      values: {},
      resources: Object.assign({}, ...data.map(({ uses }) => uses)),
      actions: data.flatMap(({ actions }) => actions ?? []),
    };
  },
  resolveRoll: () => null,
  describeRolls: () => [],
});
