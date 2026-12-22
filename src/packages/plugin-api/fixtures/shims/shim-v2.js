__shims['2'] = (function () {
  function roll(spec) {
    var keep = spec.keep ? spec.keep.mode : 'all';
    var keepCount = spec.keep ? spec.keep.count : 0;
    var result = __primitives.rollDice(spec.count, spec.sides, keep, keepCount, spec.bonus || 0);
    return { total: result.total, dice: result.dice };
  }

  var host = Object.freeze({
    apiVersion: '2.0',
    entries: Object.freeze({ get: __primitives.getEntry }),
    dice: Object.freeze({ roll: roll }),
  });

  function validate(pluginId, plugin) {
    if (!plugin || typeof plugin.derive !== 'function' || typeof plugin.roll !== 'function') {
      throw new Error('INVALID_PLUGIN: plugin ' + pluginId + ' needs the hooks derive and roll.');
    }
  }

  return {
    minor: 0,
    host: host,
    validate: validate,
    operations: {
      deriveStats: function (plugin, character) {
        return { values: plugin.derive(character, host) };
      },
      resolveRoll: function (plugin, request) {
        return plugin.roll(request, host);
      },
    },
  };
})();
