import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';

import type { Plugin } from 'vite';
import { afterAll, describe, expect, it } from 'vitest';

import { buildPreviewPage } from './build-preview-page.ts';
import { thirdPartyNotices } from './third-party-notices.ts';

const folder = mkdtempSync(join(tmpdir(), 'preview-page-'));

afterAll(() => rmSync(folder, { recursive: true, force: true }));

function installed(name: string, packageJson: object, files: Record<string, string> = {}): string {
  const root = join(folder, 'node_modules', name);
  mkdirSync(root, { recursive: true });
  writeFileSync(join(root, 'package.json'), JSON.stringify({ name, version: '1.0.0', ...packageJson }));
  for (const [file, content] of Object.entries(files)) {
    writeFileSync(join(root, file), content);
  }
  return root;
}

const contentOf = (root: string) =>
  Object.fromEntries(
    readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => join(entry.parentPath, entry.name))
      .sort()
      .map((file) => [relative(root, file), readFileSync(file, 'base64')]),
  );

describe('the page of the preview', () => {
  it('stays the same when the app gets a text that the sheet does not show', async () => {
    let wasAdded = false;
    const foreignText: Plugin = {
      name: 'foreign-text',
      enforce: 'post',
      transform(code, id) {
        if (!/shared[\\/]src[\\/]locales[\\/]de\.po$/.test(id)) {
          return null;
        }
        wasAdded = code.includes('JSON.parse("{');
        return {
          code: code.replace('JSON.parse("{', 'JSON.parse("{\\"aPageX\\":[\\"Ein Text der App\\"],'),
          map: null,
        };
      },
    };

    await buildPreviewPage({ outDir: join(folder, 'plain') });
    await buildPreviewPage({ outDir: join(folder, 'changed'), plugins: [foreignText] });

    expect(wasAdded).toBe(true);
    expect(contentOf(join(folder, 'changed'))).toEqual(contentOf(join(folder, 'plain')));
  }, 180_000);

  it('is not built with a package whose license may not be bundled', async () => {
    const copyleft = installed(
      'copyleft-thing',
      { license: 'GPL-3.0-only' },
      { 'index.js': 'window.copyleft = true;\n', LICENSE: 'GNU GENERAL PUBLIC LICENSE' },
    );
    const importsIt: Plugin = {
      name: 'imports-it',
      transform(code, id) {
        return id.endsWith('plugin-preview/src/main.tsx')
          ? `import ${JSON.stringify(join(copyleft, 'index.js'))};\n${code}`
          : null;
      },
    };

    await expect(buildPreviewPage({ outDir: join(folder, 'forbidden'), plugins: [importsIt] })).rejects.toThrow(
      'copyleft-thing 1.0.0 has the license "GPL-3.0-only", which may not be bundled into the CLI.',
    );
    expect(existsSync(join(folder, 'forbidden'))).toBe(false);
  }, 60_000);
});

describe('third party notices', () => {
  it('lists every package once, in the order of the names', () => {
    const second = installed('b-thing', { license: 'ISC' }, { 'LICENSE.md': 'license of b\r\n' });
    const first = installed('a-thing', { license: 'MIT', author: 'Ada <ada@example.org>' });

    const notices = thirdPartyNotices([second, first, second]);

    expect(notices.match(/^## .+$/gm)).toEqual(['## a-thing 1.0.0', '## b-thing 1.0.0']);
    expect(notices).toContain('MIT License\n\nCopyright (c) Ada\n');
    expect(notices).toContain('ISC\n\nlicense of b\n');
  });

  it('refuses a package without a license text that it cannot write itself', () => {
    const silent = installed('silent-thing', { license: 'BSD-3-Clause', author: 'Ada' });

    expect(() => thirdPartyNotices([silent])).toThrow('silent-thing 1.0.0 ships no license text');
  });

  it('refuses a package without a license', () => {
    expect(() => thirdPartyNotices([installed('unknown-thing', {})])).toThrow('may not be bundled');
  });
});
