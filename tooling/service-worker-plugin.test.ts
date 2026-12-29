import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { buildServiceWorker } from './service-worker-plugin.ts';

let dist = '';

async function add(file: string, content: string) {
  await mkdir(dirname(join(dist, file)), { recursive: true });
  await writeFile(join(dist, file), content);
}

const versionIn = (worker: string) => /version:"([0-9a-f]{16})"/.exec(worker)?.[1];

beforeEach(async () => {
  dist = await mkdtemp(join(tmpdir(), 'lorewyrm-sw-'));
  await add('index.html', '<!doctype html><title>shell</title>');
  await add('assets/b.js', 'b');
  await add('assets/a.js', 'a');
  await add('mail/logo.png', 'logo');
  await add('sw.js', 'the worker of the last build');
});

afterEach(() => rm(dist, { recursive: true, force: true }));

describe('buildServiceWorker', () => {
  it('lists the files of the app and embeds the shell', async () => {
    const worker = await buildServiceWorker(dist, true);

    expect(worker).toContain('files:["/assets/a.js","/assets/b.js"]');
    expect(worker).toContain('<title>shell</title>');
    expect(worker).not.toContain('/mail/logo.png');
    expect(versionIn(worker)).toBeDefined();
  });

  it('changes the version with every file and with the shell, and only then', async () => {
    const first = versionIn(await buildServiceWorker(dist, true));
    expect(versionIn(await buildServiceWorker(dist, true))).toBe(first);

    await add('assets/a.js', 'changed');
    const second = versionIn(await buildServiceWorker(dist, true));
    await add('index.html', '<!doctype html><title>other</title>');
    const third = versionIn(await buildServiceWorker(dist, true));

    expect(new Set([first, second, third]).size).toBe(3);
  });

  it('builds a worker that only removes itself when turned off', async () => {
    const worker = await buildServiceWorker(dist, false);

    expect(worker).toContain('unregister');
    expect(worker).not.toContain('respondWith');
    expect(worker).not.toContain('/assets/a.js');
  });
});
