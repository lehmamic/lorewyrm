definePlugin({
  deriveStats() {
    let text = 'x';
    for (;;) {
      text = text + text;
      if (text.length < 0) {
        return null;
      }
    }
  },
  resolveRoll() {
    return { type: 'check', total: 0, dice: [], outcome: null };
  },
});
