import deepRecursion from '../../fixtures/hostile/deep-recursion.js?raw';
import infiniteLoop from '../../fixtures/hostile/infinite-loop.js?raw';
import memoryBomb from '../../fixtures/hostile/memory-bomb.js?raw';
import networkAccess from '../../fixtures/hostile/network-access.js?raw';
import shimV2 from '../../fixtures/shims/shim-v2.js?raw';
import type { PluginBundle } from '../v1/contract.ts';

export const testShims = { v2: shimV2 };

export function scriptBundle(id: string, script: string, api = '1.0'): PluginBundle {
  return {
    manifest: { id, version: '0.0.0', api, name: { en: id }, languages: ['en', 'de'], license: 'MIT' },
    script,
    pack: { entries: [] },
  };
}

export const hostileBundles = {
  infiniteLoop: scriptBundle('hostile-infinite-loop', infiniteLoop),
  memoryBomb: scriptBundle('hostile-memory-bomb', memoryBomb),
  deepRecursion: scriptBundle('hostile-deep-recursion', deepRecursion),
  networkAccess: scriptBundle('hostile-network-access', networkAccess),
};
