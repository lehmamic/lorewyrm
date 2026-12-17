import sampleEntries from '../fixtures/entries.json';
import goldenCases from '../fixtures/golden.json';
import deepRecursion from '../fixtures/hostile/deep-recursion.js?raw';
import infiniteLoop from '../fixtures/hostile/infinite-loop.js?raw';
import memoryBomb from '../fixtures/hostile/memory-bomb.js?raw';
import primitives from '../host/primitives.js?raw';
import shimV1 from '../host/shim-v1.js?raw';
import shimV2 from '../host/shim-v2.js?raw';
import dnd2024Manifest from '../plugins/dnd-2024/manifest.json';
import dnd2024Source from '../plugins/dnd-2024/system.js?raw';
import v2DemoManifest from '../plugins/v2-demo/manifest.json';
import v2DemoSource from '../plugins/v2-demo/system.js?raw';
import type { PluginBundle, PluginOperation } from './model';
import type { HostScripts } from './script-host';

export * from './model';
export * from './script-host';
export type * from './v1';
export type * from './v2';

export const hostScripts: HostScripts = { primitives, shims: [shimV1, shimV2] };

export const bundledPlugins: Record<'dnd2024' | 'v2Demo', PluginBundle> = {
  dnd2024: { manifest: dnd2024Manifest, source: dnd2024Source, entries: sampleEntries },
  v2Demo: { manifest: v2DemoManifest, source: v2DemoSource, entries: {} },
};

export const hostilePlugins: Record<'infiniteLoop' | 'memoryBomb' | 'deepRecursion', PluginBundle> = {
  infiniteLoop: hostile('hostile-infinite-loop', infiniteLoop),
  memoryBomb: hostile('hostile-memory-bomb', memoryBomb),
  deepRecursion: hostile('hostile-deep-recursion', deepRecursion),
};

export type GoldenCase = {
  name: string;
  plugin: string;
  operation: PluginOperation;
  seed: number;
  input: unknown;
  expected: unknown;
};

export const golden: GoldenCase[] = goldenCases as GoldenCase[];

export { sampleEntries };

function hostile(id: string, source: string): PluginBundle {
  return { manifest: { id, version: '0.0.0', api: '1.0' }, source, entries: {} };
}
