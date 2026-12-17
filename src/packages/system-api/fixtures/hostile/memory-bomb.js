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
    return { kind: 'none', total: 0, natural: 0, success: false, critical: false };
  },
});
