import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import type { Plugin } from 'esbuild';

// Why: esbuild writes module paths into the output, so an absolute path would differ on every machine.
export function rawTextPlugin(packageRoot: string): Plugin {
  return {
    name: 'raw-text',
    setup: ({ onResolve, onLoad, resolve }) => {
      onResolve({ filter: /\?raw$/ }, async ({ path, resolveDir, kind, importer }) => {
        const resolved = await resolve(path.replace(/\?raw$/, ''), { resolveDir, kind, importer });
        return resolved.errors.length > 0
          ? { errors: resolved.errors }
          : { path: relative(packageRoot, resolved.path).replaceAll('\\', '/'), namespace: 'raw' };
      });
      onLoad({ filter: /.*/, namespace: 'raw' }, ({ path }) => ({
        contents: readFileSync(join(packageRoot, path), 'utf8'),
        loader: 'text',
      }));
    },
  };
}
