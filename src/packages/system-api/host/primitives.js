var __primitives = (function () {
  var state = 0;

  function reset(seed) {
    state = seed >>> 0;
  }

  function nextUint32() {
    state = (state + 0x6d2b79f5) >>> 0;
    var t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }

  function randomInt(sides) {
    return (nextUint32() % sides) + 1;
  }

  function rollDice(count, sides, keep, keepCount, bonus) {
    var rolls = [];
    for (var i = 0; i < count; i++) {
      rolls.push(randomInt(sides));
    }
    var kept = rolls.slice();
    if (keep === 'highest' || keep === 'lowest') {
      kept.sort(function (a, b) {
        return keep === 'highest' ? b - a : a - b;
      });
      kept = kept.slice(0, keepCount);
    }
    var total = bonus;
    for (var j = 0; j < kept.length; j++) {
      total += kept[j];
    }
    return { total: total, rolls: rolls, kept: kept };
  }

  function getEntry(id) {
    var json = __hostGetEntry(String(id));
    return json === null || json === undefined ? null : JSON.parse(json);
  }

  return Object.freeze({ reset: reset, randomInt: randomInt, rollDice: rollDice, getEntry: getEntry });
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

function __register(manifest, factory) {
  var major = String(manifest.api).split('.')[0];
  var shim = __shims[major];
  if (!shim) {
    throw new Error('UNSUPPORTED_API: plugin ' + manifest.id + ' needs host API ' + manifest.api + '.');
  }
  var definition = null;
  factory(
    function definePlugin(plugin) {
      definition = plugin;
    },
    shim.host,
    __safeMath,
    undefined,
  );
  if (!definition) {
    throw new Error('Plugin ' + manifest.id + ' did not call definePlugin.');
  }
  __plugins[manifest.id] = { manifest: manifest, shim: shim, plugin: definition };
}

function __dispatch(pluginId, operation, inputJson, seed) {
  var entry = __plugins[pluginId];
  if (!entry) {
    throw new Error('UNKNOWN_PLUGIN: plugin ' + pluginId + ' is not loaded.');
  }
  if (typeof entry.shim[operation] !== 'function') {
    throw new Error('Plugin ' + pluginId + ' has no operation ' + operation + '.');
  }
  __primitives.reset(seed);
  var result = entry.shim[operation](entry.plugin, JSON.parse(inputJson));
  if (result === undefined) {
    throw new Error('Plugin ' + pluginId + ' returned no result from ' + operation + '.');
  }
  return JSON.stringify(result);
}
