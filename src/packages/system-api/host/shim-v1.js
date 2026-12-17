__shims['1'] = (function () {
  var expressionPattern = /^(\d+)d(\d+)(?:(kh|kl)(\d+))?([+-]\d+)?$/;

  function parse(expression) {
    var match = expressionPattern.exec(String(expression).replace(/\s+/g, ''));
    if (!match) {
      throw new Error('Invalid dice expression: ' + expression);
    }
    return {
      count: Number(match[1]),
      sides: Number(match[2]),
      keep: match[3] ? { mode: match[3] === 'kh' ? 'highest' : 'lowest', count: Number(match[4]) } : null,
      bonus: match[5] ? Number(match[5]) : 0,
    };
  }

  function roll(dice) {
    var spec = typeof dice === 'string' ? parse(dice) : dice;
    if (!spec || !Number.isInteger(spec.count) || spec.count < 0 || spec.count > 1000) {
      throw new Error('Invalid dice: ' + JSON.stringify(dice));
    }
    return __primitives.rollDice(
      spec.count,
      spec.sides,
      spec.keep ? spec.keep.mode : 'all',
      spec.keep ? spec.keep.count : 0,
      spec.bonus || 0,
    );
  }

  var host = Object.freeze({
    apiVersion: '1.0',
    get locale() {
      return __primitives.locale();
    },
    entries: Object.freeze({ get: __primitives.getEntry }),
    dice: Object.freeze({ roll: roll }),
    random: Object.freeze({ int: __primitives.randomInt }),
    localize: function (text, locale) {
      return __primitives.localize(text, locale);
    },
  });

  var requiredHooks = ['deriveStats', 'resolveRoll'];
  var optionalHooks = ['validateChoices', 'advanceCost', 'migrate'];

  function validate(pluginId, plugin) {
    if (plugin === null || typeof plugin !== 'object') {
      throw new Error('INVALID_PLUGIN: plugin ' + pluginId + ' must pass an object to definePlugin.');
    }
    requiredHooks.forEach(function (hook) {
      if (typeof plugin[hook] !== 'function') {
        throw new Error('INVALID_PLUGIN: plugin ' + pluginId + ' has no hook ' + hook + '.');
      }
    });
    optionalHooks.forEach(function (hook) {
      if (plugin[hook] !== undefined && typeof plugin[hook] !== 'function') {
        throw new Error('INVALID_PLUGIN: hook ' + hook + ' of plugin ' + pluginId + ' is not a function.');
      }
    });
  }

  function requireObject(result, operation, property) {
    if (result === null || typeof result !== 'object' || result[property] === undefined) {
      throw new Error('INVALID_RESULT: ' + operation + ' must return an object with ' + property + '.');
    }
    return result;
  }

  return {
    minor: 0,
    host: host,
    validate: validate,
    operations: {
      deriveStats: function (plugin, character) {
        return requireObject(plugin.deriveStats(character, host), 'deriveStats', 'values');
      },
      resolveRoll: function (plugin, request) {
        return requireObject(plugin.resolveRoll(request, host), 'resolveRoll', 'dice');
      },
      validateChoices: function (plugin, draft) {
        return plugin.validateChoices ? plugin.validateChoices(draft, host) : [];
      },
      advanceCost: function (plugin, request) {
        if (!plugin.advanceCost) {
          throw new Error('UNSUPPORTED_OPERATION: the plugin has no hook advanceCost.');
        }
        return plugin.advanceCost(request, host);
      },
      migrate: function (plugin, request) {
        return plugin.migrate ? plugin.migrate(request.character, request.fromVersion, host) : request.character;
      },
    },
  };
})();
