function descend(depth) {
  return descend(depth + 1) + 1;
}

definePlugin({
  deriveStats() {
    return descend(0);
  },
  resolveRoll() {
    return { kind: 'none', total: 0, natural: 0, success: false, critical: false };
  },
});
