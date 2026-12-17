__shims['2'] = (function () {
  function roll(spec) {
    var keep = spec.keep ? spec.keep.mode : 'all';
    var keepCount = spec.keep ? spec.keep.count : 0;
    return __primitives.rollDice(spec.count, spec.sides, keep, keepCount, spec.bonus || 0);
  }

  var host = Object.freeze({
    apiVersion: '2.0',
    entries: Object.freeze({ get: __primitives.getEntry }),
    dice: Object.freeze({ roll: roll }),
  });

  return {
    host: host,
    deriveStats: function (plugin, character) {
      return plugin.deriveStats(character);
    },
    resolveRoll: function (plugin, request) {
      return plugin.resolveRoll(request);
    },
  };
})();
