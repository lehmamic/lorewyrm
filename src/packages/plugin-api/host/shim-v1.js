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
    apiVersion: '1.65',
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

  var limitsSinceMinor = 19;
  var repeatsSinceMinor = 61;
  var requiredHooks = ['deriveStats', 'resolveRoll'];
  var optionalHooks = [
    'validateChoices',
    'advanceCost',
    'migrate',
    'describeRolls',
    'difficulty',
    'options',
    'validateStep',
    'readStatblock',
    'describeStatblock',
    'describeOptions',
    'migrateStatblock',
    'statblockChoices',
    'crafting',
    'holding',
    'hazard',
    'additionTerms',
  ];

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

  function requireArray(result, operation) {
    if (!Array.isArray(result)) {
      throw new Error('INVALID_RESULT: ' + operation + ' must return an array.');
    }
    return result;
  }

  function requireData(result, operation) {
    if (result === null || typeof result !== 'object' || Array.isArray(result)) {
      throw new Error('INVALID_RESULT: ' + operation + ' must return an object.');
    }
    return result;
  }

  function withOverrides(stats, character) {
    var overrides = character && character.play && character.play.overrides;
    if (!overrides) {
      return stats;
    }
    var values = Object.assign({}, stats.values);
    var resources = Object.assign({}, stats.resources);
    Object.keys(overrides).forEach(function (key) {
      var resource = key.slice(-4) === '.max' ? key.slice(0, -4) : '';
      if (resource && Object.prototype.hasOwnProperty.call(resources, resource)) {
        resources[resource] = Object.assign({}, resources[resource], { max: overrides[key] });
      } else {
        values[key] = overrides[key];
      }
    });
    return Object.assign({}, stats, { values: values }, stats.resources ? { resources: resources } : {});
  }

  function unsupported(operation) {
    throw new Error('UNSUPPORTED_OPERATION: the plugin has no hook ' + operation + '.');
  }

  function pickedIds(selection) {
    if (!selection) {
      return [];
    }
    var spend = selection.spend || {};
    return [].concat(
      selection.options || [],
      selection.entries || [],
      Object.keys(selection.assign || {}),
      Object.keys(spend).filter(function (target) {
        return spend[target] > 0;
      }),
    );
  }

  function isWithin(ids, pool) {
    var left = pool.slice();
    return ids.every(function (id) {
      var index = left.indexOf(id);
      if (index < 0) {
        return false;
      }
      left.splice(index, 1);
      return true;
    });
  }

  function exceededLimits(state, picked, kept, choice) {
    var limits = (state && state.limits) || [];
    return limits
      .filter(function (limit) {
        var counted = picked.filter(function (id) {
          return limit.options.indexOf(id) >= 0;
        });
        return counted.length > limit.max && !(limit.sparesKept === true && isWithin(counted, kept));
      })
      .map(function (limit) {
        var issue = { code: 'limit-exceeded', message: limit.reason };
        return choice ? Object.assign(issue, { choice: choice }) : issue;
      });
  }

  function countOf(ids, wanted) {
    return ids.filter(function (id) {
      return id === wanted;
    }).length;
  }

  function minus(all, others) {
    return all.filter(function (one, index) {
      return others.indexOf(one) < 0 && all.indexOf(one) === index;
    });
  }

  function repeatedIssues(state, selection, kept, choice) {
    var options = state.options || {};
    var picked = [].concat((selection && selection.options) || [], (selection && selection.entries) || []);
    var isRefused = picked.some(function (id) {
      var isRepeatable = options[id] && options[id].repeatable === true;
      return !isRepeatable && countOf(picked, id) > Math.max(1, countOf(kept, id));
    });
    var message = {
      en: 'An option is chosen more often than allowed.',
      de: 'Eine Option ist öfter gewählt als erlaubt.',
    };
    return isRefused ? [{ code: 'repeated-option', message: host.localize(message), choice: choice }] : [];
  }

  function limitIssues(plugin, request, minor) {
    var offered = plugin.options(request, host);
    var character = request.character;
    var states = offered.states || {};
    var entryIds = (character.entries || []).map(function (entry) {
      return entry.id;
    });
    var kept = request.kept || {};
    var offeredKeys = (offered.choices || []).map(function (open) {
      return open.key;
    });
    var keys = Object.keys(states);
    return keys.concat(minus(offeredKeys, keys)).reduce(
      function (issues, key) {
        var state = states[key] || {};
        var selection = (character.choices || {})[key];
        var keptIds = pickedIds((kept.choices || {})[key]);
        return issues.concat(
          exceededLimits(state, pickedIds(selection), keptIds, key),
          minor >= repeatsSinceMinor ? repeatedIssues(state, selection, keptIds, key) : [],
        );
      },
      exceededLimits(offered.offer, entryIds, kept.entries || []),
    );
  }

  function withoutAdditions(character) {
    if (!character || !character.additions) {
      return character;
    }
    var choices = Object.assign({}, character);
    delete choices.additions;
    return choices;
  }

  return {
    minor: 65,
    host: host,
    validate: validate,
    operations: {
      deriveStats: function (plugin, character) {
        return withOverrides(requireObject(plugin.deriveStats(character, host), 'deriveStats', 'values'), character);
      },
      resolveRoll: function (plugin, request) {
        return requireObject(plugin.resolveRoll(request, host), 'resolveRoll', 'dice');
      },
      validateChoices: function (plugin, draft) {
        return plugin.validateChoices ? plugin.validateChoices(draft, host) : [];
      },
      advanceCost: function (plugin, request) {
        return plugin.advanceCost ? plugin.advanceCost(request, host) : unsupported('advanceCost');
      },
      migrate: function (plugin, request) {
        return plugin.migrate
          ? withoutAdditions(plugin.migrate(withoutAdditions(request.character), request.fromVersion, host))
          : request.character;
      },
      describeRolls: function (plugin, request) {
        return plugin.describeRolls
          ? requireArray(plugin.describeRolls(request, host), 'describeRolls')
          : unsupported('describeRolls');
      },
      difficulty: function (plugin, request) {
        return plugin.difficulty
          ? requireObject(plugin.difficulty(request, host), 'difficulty', 'rating')
          : unsupported('difficulty');
      },
      options: function (plugin, request) {
        return plugin.options ? plugin.options(request, host) : {};
      },
      validateStep: function (plugin, request, manifest) {
        var issues = plugin.validateStep ? requireArray(plugin.validateStep(request, host), 'validateStep') : [];
        var minor = Number(String(manifest.api).split('.')[1]);
        var hasLimits = plugin.options && minor >= limitsSinceMinor;
        return hasLimits ? issues.concat(limitIssues(plugin, request, minor)) : issues;
      },
      readStatblock: function (plugin, request) {
        return plugin.readStatblock
          ? requireData(plugin.readStatblock(request, host), 'readStatblock')
          : unsupported('readStatblock');
      },
      describeStatblock: function (plugin, request) {
        return plugin.describeStatblock
          ? requireObject(plugin.describeStatblock(request, host), 'describeStatblock', 'summary')
          : unsupported('describeStatblock');
      },
      describeOptions: function (plugin, request) {
        return plugin.describeOptions ? requireData(plugin.describeOptions(request, host), 'describeOptions') : {};
      },
      migrateStatblock: function (plugin, request) {
        return plugin.migrateStatblock
          ? requireData(plugin.migrateStatblock(request.data, request.fromVersion, host), 'migrateStatblock')
          : request.data;
      },
      statblockChoices: function (plugin, request) {
        return plugin.statblockChoices ? requireArray(plugin.statblockChoices(request, host), 'statblockChoices') : [];
      },
      crafting: function (plugin, request) {
        return plugin.crafting ? requireData(plugin.crafting(request, host), 'crafting') : {};
      },
      hazard: function (plugin, request) {
        return plugin.hazard ? requireData(plugin.hazard(request, host), 'hazard') : {};
      },
      holding: function (plugin, request) {
        return plugin.holding ? requireData(plugin.holding(request, host), 'holding') : {};
      },
      additionTerms: function (plugin, request) {
        return plugin.additionTerms
          ? requireData(plugin.additionTerms(request, host), 'additionTerms')
          : { offered: false };
      },
    },
  };
})();
