definePlugin({
  deriveStats(character) {
    return {
      abilities: {},
      proficiencyBonus: 0,
      hitPoints: { max: character.level * 6 },
      armorClass: 10,
    };
  },
  resolveRoll(request) {
    const result = host.dice.roll({ count: request.dice, sides: 6 });
    const natural = Math.max(...result.rolls);
    let outcome = result.total >= request.target ? 'success' : 'failure';
    if (result.rolls.every((roll) => roll === 6)) {
      outcome = 'critical-success';
    } else if (result.rolls.every((roll) => roll === 1)) {
      outcome = 'critical-failure';
    }
    return { kind: 'pool', total: result.total, natural, outcome };
  },
});
