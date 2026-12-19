import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AgentId, AgentState, SetupJobError } from '../../../preload/agent-api';
import { createAntigravitySetup, readAccount, readQuotas } from '../antigravity/antigravity-setup';
import { createClaudeSetup } from '../claude/claude-setup';
import { createCodexSetup } from '../codex/codex-setup';
import { answer, fakePrograms, temporaryFolder } from '../test-dependencies';
import { AgentSetups } from './agent-setups';
import { updateStepFor } from './brew-upgrade';
import { findLoginLink } from './login-link';
import { SetupJobs, setupTimeoutMs } from './setup-jobs';
import type { ProcessListener, StartProcess } from './start-process';

const version = { '--version': answer('2.1.353 (Claude Code)') };

describe('detection', () => {
  it.each([
    ['missing without a program', {}, null, { state: 'missing' }],
    ['missing when it does not start', { '--version': answer('', 126) }, undefined, { state: 'missing' }],
    ['too old', { '--version': answer('2.0.0') }, undefined, { state: 'too-old', version: '2.0.0' }],
    [
      'logged out',
      { ...version, 'auth status --json': answer('{"loggedIn":false}', 1) },
      undefined,
      { state: 'logged-out' },
    ],
    [
      'ready',
      { ...version, 'auth status --json': answer('{"loggedIn":true,"email":"mira@example.com"}') },
      undefined,
      { state: 'ready', account: 'mira@example.com' },
    ],
    ['ready with an unknown login', version, undefined, { state: 'ready', isLoginUnknown: true }],
  ])('finds Claude %s', async (_name, answers, path, expected) => {
    await expect(createClaudeSetup(fakePrograms(answers, { path })).detect()).resolves.toMatchObject(expected);
  });

  it('reads the login of Codex and Antigravity from the exit code', async () => {
    const home = await temporaryFolder();
    const codex = fakePrograms({ '--version': answer('codex-cli 0.179.0'), 'login status': answer('') });
    const antigravity = fakePrograms({ '--version': answer('1.6.0'), 'login --status': answer('', 1) });

    await expect(createCodexSetup(codex, `${home}/codex`).detect()).resolves.toMatchObject({ state: 'ready' });
    await expect(createAntigravitySetup(antigravity, `${home}/agy`).detect()).resolves.toMatchObject({
      state: 'logged-out',
    });
  });

  it('reads account and quota of Antigravity', () => {
    expect(readAccount('You are signed in as mira@example.com.')).toBe('mira@example.com');
    expect(
      readQuotas('{"command":{"data":{"groups":[{"name":"Pro","buckets":[{"remaining_fraction":0.4},{}]}]}}}'),
    ).toEqual([{ name: 'Pro', remaining: 0.4 }]);
    expect(readQuotas('nothing')).toEqual([]);
  });
});

describe('steps', () => {
  it('installs with the official script of the platform', () => {
    expect(createClaudeSetup(fakePrograms({})).installStep().command).toEqual({
      file: '/bin/bash',
      args: ['-c', 'set -o pipefail; curl -fsSL https://claude.ai/install.sh | bash'],
    });
    expect(createClaudeSetup(fakePrograms({}, { platform: 'win32' })).installStep().command.file).toBe(
      'powershell.exe',
    );
  });

  it('leaves a program of Homebrew to Homebrew', () => {
    const command = { file: '/opt/homebrew/bin/agy', args: ['update'] };

    expect(updateStepFor(command, 'agy update', () => '/opt/homebrew/Caskroom/antigravity/1.6.0/agy')).toEqual({
      command: null,
      typed: 'brew upgrade --cask antigravity',
    });
    expect(updateStepFor(command, 'agy update', (file) => file)).toEqual({ command, typed: 'agy update' });
  });

  it('takes a login link only whole and from an allowed host', () => {
    const isAllowed = (host: string) => host === 'claude.ai';

    expect(findLoginLink('open https://claude.ai/oauth?x=1 now', isAllowed)).toBe('https://claude.ai/oauth?x=1');
    expect(findLoginLink('open https://claude.ai/oau', isAllowed)).toBeUndefined();
    expect(findLoginLink('https://claude.ai.evil.example/ https://evil.example/claude.ai ', isAllowed)).toBeUndefined();
  });
});

describe('setup jobs', () => {
  let process: ProcessListener;
  const handle = { write: vi.fn(), end: vi.fn(), kill: vi.fn() };
  const start: StartProcess = (_command, _options, listener) => {
    process = listener;
    return handle;
  };
  const openExternally = vi.fn();

  function create(answers: Parameters<typeof fakePrograms>[0], path: { current: string | null }) {
    const programs = { ...fakePrograms(answers), which: () => path.current ?? undefined };
    const jobs = new SetupJobs(programs, () => undefined, start);
    return new AgentSetups([createClaudeSetup(programs)], jobs, openExternally, () => undefined);
  }

  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });
  afterEach(() => vi.useRealTimers());

  it('installs, checks again and runs one job at a time', async () => {
    const path = { current: null as string | null };
    const setups = create({ ...version, 'auth status --json': answer('{"loggedIn":false}') }, path);
    await setups.check();
    setups.install(AgentId.Claude);
    expect(() => setups.install(AgentId.Claude)).toThrow('Another setup job');

    path.current = '/opt/claude';
    process.onOutput(`\u001b[32m${'x'.repeat(4_000)}done`);
    process.onExit(0);
    await vi.waitFor(() => expect(setups.job?.isRunning).toBe(false));

    expect(setups.job?.error).toBeUndefined();
    expect(setups.job?.output).toHaveLength(3_000);
    expect(setups.stateOf(AgentId.Claude)).toBe(AgentState.LoggedOut);
  });

  it.each([
    [0, SetupJobError.NotFoundAfterInstall],
    [1, SetupJobError.InstallFailed],
  ])('reports a program that is still missing after exit code %s', async (code, error) => {
    const setups = create({}, { current: null });
    setups.install(AgentId.Claude);
    process.onExit(code);

    await vi.waitFor(() => expect(setups.job).toMatchObject({ isRunning: false, error }));
  });

  it('stops a job that is cancelled or takes too long', () => {
    const setups = create({}, { current: null });
    setups.install(AgentId.Claude);
    setups.cancel();
    expect(setups.job?.error).toBe(SetupJobError.Cancelled);

    setups.install(AgentId.Claude);
    vi.advanceTimersByTime(setupTimeoutMs);
    expect(setups.job?.error).toBe(SetupJobError.TooSlow);
    expect(handle.kill).toHaveBeenCalledTimes(2);
  });

  it('opens only the printed login page and passes on only a plausible code', async () => {
    const setups = create(version, { current: '/opt/claude' });
    await setups.check();
    setups.openLoginPage();
    expect(openExternally).not.toHaveBeenCalled();

    setups.login(AgentId.Claude);
    process.onOutput('Visit https://claude.ai/oauth/authorize?code=1 \nPaste code here: ');
    expect(setups.job).toMatchObject({ hasLoginPage: true, isCodeWanted: true });
    setups.openLoginPage();
    expect(openExternally).toHaveBeenCalledExactlyOnceWith('https://claude.ai/oauth/authorize?code=1');

    expect(setups.sendLoginCode('no; code')).toBe(false);
    expect(setups.sendLoginCode(' abc#123 ')).toBe(true);
    expect(handle.write).toHaveBeenCalledExactlyOnceWith('abc#123\n');
  });
});
