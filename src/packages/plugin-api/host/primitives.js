var __primitives = (function () {
  var state = 0;
  var currentLocale = 'en';

  function reset(seed, locale) {
    state = seed >>> 0;
    currentLocale = locale || 'en';
  }

  function nextUint32() {
    state = (state + 0x6d2b79f5) >>> 0;
    var t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }

  function randomInt(sides) {
    if (!Number.isInteger(sides) || sides < 1) {
      throw new Error('Invalid number of sides: ' + sides);
    }
    return (nextUint32() % sides) + 1;
  }

  function rollDice(count, sides, keep, keepCount, bonus) {
    var rolls = [];
    for (var i = 0; i < count; i++) {
      rolls.push(randomInt(sides));
    }
    var order = rolls.map(function (_, index) {
      return index;
    });
    if (keep === 'highest' || keep === 'lowest') {
      order.sort(function (a, b) {
        var difference = keep === 'highest' ? rolls[b] - rolls[a] : rolls[a] - rolls[b];
        return difference !== 0 ? difference : a - b;
      });
      order = order.slice(0, keepCount);
    }
    var keptIndexes = {};
    var kept = [];
    var total = bonus;
    for (var j = 0; j < order.length; j++) {
      keptIndexes[order[j]] = true;
      kept.push(rolls[order[j]]);
      total += rolls[order[j]];
    }
    var dice = rolls.map(function (value, index) {
      return { sides: sides, value: value, kept: keptIndexes[index] === true };
    });
    return { total: total, rolls: rolls, kept: kept, dice: dice };
  }

  function getEntry(id) {
    var json = __hostGetEntry(String(id));
    return json === null || json === undefined ? null : JSON.parse(json);
  }

  function locale() {
    return currentLocale;
  }

  function localize(text, requested) {
    if (text === null || text === undefined) {
      return '';
    }
    if (typeof text === 'string') {
      return text;
    }
    var wanted = requested || currentLocale;
    if (typeof text[wanted] === 'string') {
      return text[wanted];
    }
    var language = wanted.split('-')[0];
    if (typeof text[language] === 'string') {
      return text[language];
    }
    return typeof text.en === 'string' ? text.en : '';
  }

  return Object.freeze({
    reset: reset,
    randomInt: randomInt,
    rollDice: rollDice,
    getEntry: getEntry,
    locale: locale,
    localize: localize,
  });
})();

var __shims = {};
var __plugins = {};

var __safeMath = (function () {
  var copy = {};
  Object.getOwnPropertyNames(Math).forEach(function (name) {
    copy[name] = Math[name];
  });
  copy.random = function () {
    throw new Error('Math.random is not available in a plugin, use host.dice.');
  };
  return Object.freeze(copy);
})();

function __checkIntegers(value, path) {
  if (typeof value === 'number') {
    if (!Number.isInteger(value)) {
      throw new Error('NON_INTEGER_RESULT: ' + path + ' is ' + value + ', a result may contain only integers.');
    }
    return;
  }
  if (Array.isArray(value)) {
    for (var i = 0; i < value.length; i++) {
      __checkIntegers(value[i], path + '[' + i + ']');
    }
    return;
  }
  if (value !== null && typeof value === 'object') {
    var keys = Object.keys(value);
    for (var j = 0; j < keys.length; j++) {
      __checkIntegers(value[keys[j]], path + '.' + keys[j]);
    }
  }
}

function __register(manifest, factory) {
  var parts = /^(\d+)\.(\d+)$/.exec(String(manifest.api));
  var shim = parts ? __shims[parts[1]] : undefined;
  if (!shim || Number(parts[2]) > shim.minor) {
    throw new Error('UNSUPPORTED_API: plugin ' + manifest.id + ' needs host API ' + manifest.api + '.');
  }
  var definition = null;
  factory(
    function definePlugin(plugin) {
      definition = plugin;
      return plugin;
    },
    shim.host,
    __safeMath,
    undefined,
  );
  if (!definition) {
    throw new Error('INVALID_PLUGIN: plugin ' + manifest.id + ' did not call definePlugin.');
  }
  shim.validate(manifest.id, definition);
  __plugins[manifest.id] = { manifest: manifest, shim: shim, plugin: definition };
}

function __hasHook(pluginId, hook) {
  var entry = __plugins[pluginId];
  return !!entry && typeof entry.plugin[hook] === 'function';
}

function __dispatch(pluginId, operation, inputJson, seed, locale) {
  var entry = __plugins[pluginId];
  if (!entry) {
    throw new Error('UNKNOWN_PLUGIN: plugin ' + pluginId + ' is not loaded.');
  }
  var handler = entry.shim.operations[operation];
  if (typeof handler !== 'function') {
    throw new Error('UNSUPPORTED_OPERATION: host API ' + entry.manifest.api + ' has no operation ' + operation + '.');
  }
  __primitives.reset(seed, locale);
  var result = handler(entry.plugin, JSON.parse(inputJson), entry.manifest);
  if (result === undefined) {
    throw new Error('Plugin ' + pluginId + ' returned no result from ' + operation + '.');
  }
  __checkIntegers(result, operation);
  return JSON.stringify(result);
}
