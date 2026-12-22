import { networkApis } from '@lorewyrm/plugin-api/host';

const allowedGlobals = new Set([
  'AggregateError',
  'Array',
  'ArrayBuffer',
  'BigInt',
  'BigInt64Array',
  'BigUint64Array',
  'Boolean',
  'DataView',
  'Error',
  'EvalError',
  'FinalizationRegistry',
  'Float16Array',
  'Float32Array',
  'Float64Array',
  'Function',
  'Infinity',
  'Int16Array',
  'Int32Array',
  'Int8Array',
  'Iterator',
  'JSON',
  'Map',
  'Math',
  'NaN',
  'Number',
  'Object',
  'Promise',
  'Proxy',
  'RangeError',
  'ReferenceError',
  'Reflect',
  'RegExp',
  'Set',
  'String',
  'Symbol',
  'SyntaxError',
  'TypeError',
  'URIError',
  'Uint16Array',
  'Uint32Array',
  'Uint8Array',
  'Uint8ClampedArray',
  'WeakMap',
  'WeakRef',
  'WeakSet',
  'console',
  'constructor',
  'decodeURI',
  'decodeURIComponent',
  'encodeURI',
  'encodeURIComponent',
  'escape',
  'eval',
  'globalThis',
  'isFinite',
  'isNaN',
  'parseFloat',
  'parseInt',
  'self',
  'undefined',
  'unescape',
]);

function fix(target: object, name: string, value: unknown) {
  Object.defineProperty(target, name, { value, configurable: false, writable: false });
}

function removeGlobals() {
  for (
    let target: object | null = globalThis;
    target && target !== Object.prototype;
    target = Object.getPrototypeOf(target) as object | null
  ) {
    for (const name of Object.getOwnPropertyNames(target)) {
      if (allowedGlobals.has(name)) {
        continue;
      }
      const property = Object.getOwnPropertyDescriptor(target, name)!;
      if (property.configurable || property.writable) {
        fix(target, name, undefined);
      }
    }
  }
}

function blockCodeFromText() {
  function blocked() {
    throw new Error('A plugin must not run code from text.');
  }
  blocked.prototype = Function.prototype;
  const samples = [function () {}, async function () {}, function* () {}, async function* () {}];
  for (const sample of samples) {
    fix(Object.getPrototypeOf(sample) as object, 'constructor', blocked);
  }
  fix(globalThis, 'Function', blocked);
  fix(globalThis, 'eval', blocked);
}

function requireNoNetwork() {
  const reachable = networkApis.filter((name) => (globalThis as Record<string, unknown>)[name] !== undefined);
  if (reachable.length > 0) {
    throw new Error(`The plugin worker could not block ${reachable.join(', ')}.`);
  }
}

export function lockWorkerScope() {
  removeGlobals();
  blockCodeFromText();
  requireNoNetwork();
  Math.random = () => {
    throw new Error('Math.random is not available in a plugin, use host.dice.');
  };
}
