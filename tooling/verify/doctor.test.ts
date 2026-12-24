import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { expect, it } from 'vitest';

import { findImports, findNewerFile } from './doctor.ts';

it('knows every script that the harness has loaded', () => {
  const scripts = [...findImports('harness.ts')];
  expect(scripts).toEqual(expect.arrayContaining(['harness.ts', 'steps.ts', 'surface.ts', 'report.ts', 'instance.ts']));
  expect(scripts).not.toContain('commands.ts');
});

it('takes a changed source as newer than the build, but not what the build itself writes', () => {
  const folder = mkdtempSync(join(tmpdir(), 'verify-doctor-'));
  try {
    mkdirSync(join(folder, '.swc/plugins'), { recursive: true });
    writeFileSync(join(folder, '.swc/plugins/cache'), '');
    expect(findNewerFile(folder, 0)).toBeNull();
    writeFileSync(join(folder, 'index.ts'), '');
    expect(findNewerFile(folder, 0)).toBe(join(folder, 'index.ts'));
  } finally {
    rmSync(folder, { recursive: true });
  }
});
