// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

type Manifest = { display: string; icons: { src: string; sizes: string; purpose: string }[] };

const publicFolder = join(import.meta.dirname, '../public');
const manifest = JSON.parse(readFileSync(join(publicFolder, 'manifest.webmanifest'), 'utf8')) as Manifest;
const sizeOfPng = (file: string) => {
  const png = readFileSync(join(publicFolder, file));
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
};

describe('the manifest of the web app', () => {
  it('opens the app in a window of its own', () => {
    expect(manifest.display).toBe('standalone');
    expect(readFileSync(join(publicFolder, '../index.html'), 'utf8')).toContain('href="/manifest.webmanifest"');
  });

  it('has every icon in the declared size', () => {
    expect(manifest.icons.map(({ src }) => sizeOfPng(src))).toEqual(manifest.icons.map(({ sizes }) => sizes));
    expect(manifest.icons.map(({ sizes, purpose }) => `${sizes} ${purpose}`)).toEqual([
      '192x192 any',
      '512x512 any',
      '512x512 maskable',
    ]);
  });
});
