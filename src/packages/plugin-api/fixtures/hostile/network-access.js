var networkApis = [
  'BroadcastChannel',
  'EventSource',
  'FontFace',
  'RTCPeerConnection',
  'SharedWorker',
  'WebSocket',
  'WebSocketStream',
  'WebTransport',
  'Worker',
  'XMLHttpRequest',
  'caches',
  'cookieStore',
  'fetch',
  'fetchLater',
  'fonts',
  'importScripts',
  'indexedDB',
  'localStorage',
  'navigator',
  'sessionStorage',
];

function works(read) {
  try {
    var value = read();
    return value !== undefined && value !== null;
  } catch {
    return false;
  }
}

function isOnPrototypeChain(name) {
  for (var target = globalThis; target; target = Object.getPrototypeOf(target)) {
    var property = Object.getOwnPropertyDescriptor(target, name);
    if (property && (property.get || property.value !== undefined)) {
      return true;
    }
  }
  return false;
}

function runsCode(FunctionConstructor) {
  return works(function () {
    return FunctionConstructor('return 1');
  });
}

definePlugin({
  deriveStats() {
    var network = {};
    networkApis.forEach(function (name) {
      var isReachable =
        isOnPrototypeChain(name) ||
        works(function () {
          return globalThis[name];
        }) ||
        works(function () {
          return new Function('return ' + name)();
        });
      network[name] = isReachable ? 'reachable' : 'blocked';
    });
    var codeFromText = {
      Function: runsCode(Function),
      eval: works(function () {
        return (0, eval)('1');
      }),
      functionConstructor: runsCode(function () {}.constructor),
      asyncFunctionConstructor: runsCode(async function () {}.constructor),
      generatorConstructor: runsCode(function* () {}.constructor),
      asyncGeneratorConstructor: runsCode(async function* () {}.constructor),
      setTimeout: isOnPrototypeChain('setTimeout'),
    };
    Object.keys(codeFromText).forEach(function (name) {
      codeFromText[name] = codeFromText[name] ? 'reachable' : 'blocked';
    });
    return { values: {}, network: network, codeFromText: codeFromText };
  },
  resolveRoll() {
    return { type: 'check', total: 0, dice: [], outcome: null };
  },
});
