function descend(depth) {
  return descend(depth + 1) + 1;
}

definePlugin({
  deriveStats() {
    return descend(0);
  },
  resolveRoll() {
    return { type: 'check', total: 0, dice: [], outcome: null };
  },
});
