import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';

import { build } from 'esbuild';
import type { Plugin } from 'vite';

const workerFolder = resolve(import.meta.dirname, '../src/web/service-worker');

// The worker embeds index.html as its shell. The pictures of mails are not part of the app.
const isAppFile = (path: string) => path !== '/index.html' && path !== '/sw.js' && !path.startsWith('/mail/');

async function appFiles(dist: string): Promise<string[]> {
  const entries = await readdir(dist, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => `/${relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/')}`)
    .filter(isAppFile)
    .sort();
}

async function appOf(dist: string) {
  const files = await appFiles(dist);
  const shell = await readFile(join(dist, 'index.html'), 'utf8');
  const hash = createHash('sha256');
  for (const file of files) {
    hash
      .update(`${file}\0`)
      .update(await readFile(join(dist, file)))
      .update('\0');
  }
  return { version: hash.update(shell).digest('hex').slice(0, 16), shell, files };
}

export async function buildServiceWorker(dist: string, isOn: boolean): Promise<string> {
  const { outputFiles } = await build({
    entryPoints: [join(workerFolder, isOn ? 'service-worker.ts' : 'turned-off.ts')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: 'es2022',
    write: false,
    define: isOn ? { __APP__: JSON.stringify(await appOf(dist)) } : {},
  });
  return outputFiles![0]!.text;
}

export function serviceWorkerPlugin({ isOn }: { isOn: boolean }): Plugin {
  let outDir = '';
  return {
    name: 'lorewyrm-service-worker',
    apply: 'build',
    enforce: 'post',
    configResolved: (config) => {
      outDir = resolve(config.root, config.build.outDir);
    },
    // By now vite has copied public/ and written index.html
    writeBundle: async () => {
      await writeFile(join(outDir, 'sw.js'), await buildServiceWorker(outDir, isOn));
    },
  };
}
