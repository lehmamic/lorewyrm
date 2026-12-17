__shims['1'] = (function () {
  var expressionPattern = /^(\d+)d(\d+)(?:(kh|kl)(\d+))?([+-]\d+)?$/;

  function roll(expression) {
    var match = expressionPattern.exec(String(expression).replace(/\s+/g, ''));
    if (!match) {
      throw new Error('Invalid dice expression: ' + expression);
    }
    var keep = match[3] === 'kh' ? 'highest' : match[3] === 'kl' ? 'lowest' : 'all';
    var result = __primitives.rollDice(
      Number(match[1]),
      Number(match[2]),
      keep,
      match[4] ? Number(match[4]) : 0,
      match[5] ? Number(match[5]) : 0,
    );
    return { total: result.total, rolls: result.rolls };
  }

  var host = Object.freeze({
    apiVersion: '1.0',
    entries: Object.freeze({ get: __primitives.getEntry }),
    dice: Object.freeze({ roll: roll }),
  });

  function outcome(result) {
    if (result.critical) {
      return result.success ? 'critical-success' : 'critical-failure';
    }
    return result.success ? 'success' : 'failure';
  }

  return {
    host: host,
    deriveStats: function (plugin, character) {
      var stats = plugin.deriveStats(character);
      return {
        abilities: stats.abilities,
        proficiencyBonus: stats.proficiencyBonus,
        hitPoints: { max: stats.hitPoints },
        armorClass: stats.armorClass,
      };
    },
    resolveRoll: function (plugin, request) {
      var result = plugin.resolveRoll(request);
      return { kind: result.kind, total: result.total, natural: result.natural, outcome: outcome(result) };
    },
  };
})();
