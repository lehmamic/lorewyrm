import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { runCli } from './cli.ts';
import { commands, topics } from './commands.ts';
import { verbs } from './steps.ts';

vi.mock('./instance.ts', async (original) => {
  const actual = await original<typeof import('./instance.ts')>();
  const { CliError } = await import('./cli.ts');
  return {
    ...actual,
    readInstance: () => null,
    requireInstance: () => {
      throw new CliError('Nothing is launched from this checkout.', 'Run: launch');
    },
  };
});

const cli = (...argv: string[]) => runCli(argv, commands, topics);
const json = async (...argv: string[]) => {
  const { stdout, stderr, exitCode } = await cli(...argv, '--json');
  expect(stderr).toBe('');
  return { exitCode, answer: JSON.parse(stdout) as Record<string, unknown> };
};

describe('help', () => {
  it('starts short, names every command and leads to more', async () => {
    const { stdout, exitCode } = await cli();
    expect(exitCode).toBe(0);
    expect(stdout.split('\n').length).toBeLessThan(35);
    for (const name of Object.keys(commands)) {
      expect(stdout).toContain(`  ${name} `);
    }
    expect(stdout).toContain('help steps');
  });

  it.each(Object.keys(commands))('explains %s with usage and options', async (name) => {
    const { stdout, exitCode } = await cli(name, '--help');
    expect(exitCode).toBe(0);
    expect(stdout).toContain(`verify.ts ${name}`);
    expect(stdout).toContain('--json');
    expect((await cli('help', name)).stdout).toBe(stdout);
  });

  it('lists every step', async () => {
    const { stdout } = await cli('help', 'steps');
    for (const { usage, summary } of Object.values(verbs)) {
      expect(stdout).toContain(usage);
      expect(stdout).toContain(summary);
    }
  });
});

describe('a wrong call', () => {
  it.each([
    [['docter'], /Unknown command "docter"\. Did you mean "doctor"\?/, /Commands: setup/],
    [['cleanup', '--dryrun'], /"cleanup" has no option --dryrun\. It has --dry-run/, /cleanup --help/],
    [['doctor', '--as', 'gm'], /"doctor" has no option --as/, /doctor --help/],
    [['do'], /takes at least 1 arguments, got 0/, /single quotes/],
    [['do', 'clik button "A"', '--dry-run'], /Did you mean "click"\?/, /Nothing was run.*help steps/],
    [['do', 'click', '--dry-run'], /names no element.*Expected: click <element>/, /Nothing was run/],
    [['do', 'info', '--as', 'gmm'], /Unknown person "gmm"/, /--as gm/],
    [['do', 'info', '--feature', 'a/b'], /cannot name the evidence folder/, /my-change/],
    [['journey', 'create-campain'], /Did you mean "create-campaign"/, /Journeys: /],
    [['do', 'info', '--on', 'phone'], /does not run on "phone"/, /--on studio/],
    [['do', 'info', '--update', '9.9.0'], /Only the Studio has updates/, /--on studio/],
    [['do', 'info', '--on', 'studio', '--update', 'soon'], /"soon" is not a version/, /9\.9\.0/],
    [['do', 'mcp get_viewer {nope'], /not JSON.*Expected: mcp <tool>/, /Nothing was run/],
    [['smoke', 'studo', '--dry-run'], /Did you mean "studio"/, /web, studio, inspect-report/],
    [['logs', 'server', '--lines', 'all'], /not a number of lines/, /--lines 80/],
    [['help', 'nothing'], /no help for "nothing"/, /Topics: steps/],
  ])('%j says what is wrong and what to do', async (argv, message, next) => {
    const text = await cli(...argv);
    expect(text).toMatchObject({ exitCode: 2, stdout: '' });
    expect(text.stderr).toMatch(message);
    expect(text.stderr).toMatch(next);
    const { answer, exitCode } = await json(...argv);
    expect(exitCode).toBe(2);
    expect(answer).toMatchObject({
      ok: false,
      error: expect.stringMatching(message),
      next: expect.stringMatching(next),
    });
  });

  it('without an instance leads to launch', async () => {
    const { answer, exitCode } = await json('doctor');
    expect(exitCode).toBe(1);
    expect(answer).toMatchObject({ ok: false, next: 'Run: launch' });
  });

  it('lists every wrong step for a program', async () => {
    const { answer } = await json('do', 'clik', 'info', 'shot a/b');
    expect(answer.problems).toMatchObject([{ step: 'clik' }, { step: 'shot a/b' }]);
  });
});

describe('--dry-run', () => {
  it('reads steps and journeys without an instance', async () => {
    expect((await cli('do', 'signin', 'info', '--dry-run')).stdout).toContain(
      'nothing was run:\nas gm\n  signin\n  info',
    );
    expect((await json('journey', 'create-campaign', '--dry-run')).answer).toMatchObject({ ok: true, dryRun: true });
  });

  it('reads an update of the Studio', async () => {
    const { stdout } = await cli('do', 'info', '--on', 'studio', '--update', '9.9.0', '--dry-run');
    expect(stdout).toContain('as gm with update 9.9.0\n  info');
  });

  it('says what the smoke tests would run', async () => {
    const { answer } = await json('smoke', 'web', '--only', 'plan mode', '--dry-run');
    expect(answer).toMatchObject({ ok: true, dryRun: true, build: ['npm', 'run', 'build'] });
    expect(answer.test).toContain('--project=web');
  });

  it('is there for every command that stops, deletes, installs or writes', () => {
    const without = Object.keys(commands).filter((name) => !commands[name]!.options.includes('dry-run'));
    expect(without).toEqual(['launch', 'doctor', 'rebuild-web', 'rebuild-studio', 'logs', 'traces', 'token']);
  });
});

it('helps in a fresh clone, before the npm packages are there', () => {
  const folder = mkdtempSync(join(tmpdir(), 'verify-clone-'));
  const scripts = join(folder, 'tooling/verify');
  cpSync(import.meta.dirname, scripts, { recursive: true });
  const start = (...argv: string[]) =>
    spawnSync(process.execPath, [join(scripts, 'verify.ts'), ...argv], { cwd: folder, encoding: 'utf8' });
  expect(start('--help')).toMatchObject({ status: 0, stdout: expect.stringContaining('setup') });
  expect(start('help', 'steps')).toMatchObject({ status: 1, stderr: expect.stringContaining('verify.ts setup') });
  rmSync(folder, { recursive: true });
});
