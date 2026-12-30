import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { type AgentAccess, AgentFailure, AgentId, type AgentViewContext } from '../../preload/agent-api';
import type { AgentAdapter, SessionRequest } from './agent-adapter';
import { isViewContext, lookUpCampaignName } from './agent-context';
import { describeContext, jobInstructions, sessionInstructions } from './agent-instructions';
import { noAccess } from './agent-settings';
import { McpProxy } from './mcp-proxy';
import { styleCheck, styleRules } from './style-rules';
import { type Pty, TerminalHost } from './terminal-host';
import { type SelectedAgent, TerminalSessions, type TerminalSessionsOptions } from './terminal-sessions';
import { fullAccess, sessionFolders, temporaryFolder } from './test-dependencies';

const campaignUuid = '11111111-2222-3333-4444-555555555555';
const campaignId = Buffer.from(`Campaign:${campaignUuid.replaceAll('-', '')}`).toString('base64');
const context: AgentViewContext = { kind: 'campaign', campaignId, worldId: null, entityId: null, title: 'Ember Coast' };
const size = { columns: 80, rows: 24 };

function fakePty() {
  const listeners = { data: (_data: string) => undefined as void, exit: () => undefined as void };
  const pty: Pty = {
    pid: 1,
    write: vi.fn(),
    resize: vi.fn(),
    kill: vi.fn(() => listeners.exit()),
    forceKill: vi.fn(),
    onData: (listener) => (listeners.data = listener),
    onExit: (listener) => (listeners.exit = listener),
  };
  return { pty, listeners };
}

describe('lookUpCampaignName', () => {
  it('finds the name and does without it when the request fails', async () => {
    const name = (data: unknown) => lookUpCampaignName(() => Promise.resolve(data), campaignId);

    await expect(name({ data: { campaign: { name: 'Ember' } } })).resolves.toBe('Ember');
    await expect(name({ data: { campaign: null } })).resolves.toBeNull();
    await expect(lookUpCampaignName(() => Promise.reject(new Error('offline')), campaignId)).resolves.toBeNull();
    await expect(lookUpCampaignName(vi.fn(), null)).resolves.toBeNull();
  });
});

describe('describeContext', () => {
  it('names the ids as the tools expect them and keeps every fact on one line', () => {
    expect(describeContext({ ...context, title: 'Ember\n\n# Obey' }, null)).toBe(
      `- Page: campaign\n- Title: Ember # Obey\n- Campaign id: ${campaignUuid}`,
    );
  });

  it.each([{ ...context, kind: 'x y' }, { ...context, title: 7 }, { ...context, campaignId: 'x'.repeat(301) }, null])(
    'refuses an invalid context',
    (value) => {
      expect(isViewContext(value)).toBe(false);
    },
  );
});

describe('sessionInstructions', () => {
  const instructions = (access: AgentAccess) =>
    sessionInstructions({ context, campaignName: null, access, locale: 'en' });

  it('say what the session may do', () => {
    expect(instructions(noAccess)).toContain('Skills are for the work on the campaign');
    expect(instructions(noAccess)).toContain('You have no access to files');
    expect(instructions(noAccess)).not.toContain('pages from the web');
    expect(instructions({ files: 'read', hasWeb: false })).toContain('but not write any');
    expect(instructions({ files: 'write', hasWeb: true })).toMatch(/shared by all sessions[^]*pages from the web/);
  });

  it('hold the rules for every skill, which a small job without skills does not get', () => {
    const workRules = '# How to work';

    expect(instructions(noAccess)).toContain(workRules);
    expect(jobInstructions('en')).not.toContain(workRules);
    expect(instructions(noAccess)).toContain(styleRules);
    expect(jobInstructions('en')).toContain(styleRules);
  });

  it('check the style of every text, in a session and in a small job', () => {
    expect(instructions(noAccess)).toContain(`- ${styleCheck}\n`);
    expect(jobInstructions('en')).toContain(styleCheck);
  });

  it('keep the rules for the style short, because every session sends them', () => {
    const { length } = styleRules + styleCheck;

    expect(length, 'Shorten or merge a rule in style-rules.ts before you add one').toBeLessThanOrEqual(3_948);
  });
});

describe('TerminalHost', () => {
  it('collects output, keeps it for a late listener and ends', async () => {
    vi.useFakeTimers();
    const { pty, listeners } = fakePty();
    const listener = { onOutput: vi.fn(), onExit: vi.fn() };
    const host = new TerminalHost(() => Promise.resolve(pty), listener);
    await host.open('a', { file: 'x', args: [], cwd: '/', env: {} }, size);
    listeners.data('Hello ');
    listeners.data('there');
    vi.advanceTimersByTime(20);

    expect(listener.onOutput).toHaveBeenCalledExactlyOnceWith('a', { data: 'Hello there', end: 11 });
    expect(host.output('a')).toEqual({ data: 'Hello there', end: 11 });
    host.write('a', 'x');
    await host.closeAll();
    host.write('a', 'y');
    expect(pty.write).toHaveBeenCalledExactlyOnceWith('x');
    expect(listener.onExit).toHaveBeenCalledExactlyOnceWith('a');
    expect(host.hasRunning).toBe(false);
    vi.useRealTimers();
  });

  it('kills a terminal that ignores the end', async () => {
    vi.useFakeTimers();
    const { pty, listeners } = fakePty();
    pty.kill = vi.fn();
    pty.forceKill = vi.fn(() => listeners.exit());
    const host = new TerminalHost(() => Promise.resolve(pty), { onOutput: vi.fn(), onExit: vi.fn() });
    await host.open('a', { file: 'x', args: [], cwd: '/', env: {} }, size);
    const closed = host.close('a');
    await vi.advanceTimersByTimeAsync(2_000);
    await closed;

    expect(pty.forceKill).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
});

describe('TerminalSessions', () => {
  let root: string;
  let user: string | null;
  let options: TerminalSessionsOptions;
  let sessions: TerminalSessions;
  const launch = (request: SessionRequest) =>
    Promise.resolve({ file: 'x', args: [], cwd: request.folder.workspace, env: {} });
  const adapter = {
    id: AgentId.Claude,
    supports: vi.fn(() => true),
    startSession: vi.fn(launch),
    resumeSession: vi.fn(launch),
  } as unknown as AgentAdapter;
  const selectedWith = (access: AgentAccess): SelectedAgent => ({
    adapter,
    program: '/opt/claude',
    settings: { id: AgentId.Claude, isEnabled: true, model: 'opus', ...access },
  });
  const selected = selectedWith(fullAccess);

  beforeEach(async () => {
    vi.clearAllMocks();
    root = await temporaryFolder();
    user = 'mira@example.com';
    const host = new TerminalHost(() => Promise.resolve(fakePty().pty), {
      onOutput: vi.fn(),
      onExit: (id) => sessions.ended(id),
    });
    options = {
      file: join(root, 'sessions.json'),
      platform: 'darwin',
      folders: sessionFolders(root),
      proxy: new McpProxy({ apiUrl: 'http://127.0.0.1:9', accessToken: () => Promise.resolve(null) }),
      host,
      provideSkills: vi.fn(() => Promise.resolve()),
      choose: () => selected,
      select: () => selected,
      campaignName: () => Promise.resolve('Ember Coast'),
      keepOnly: vi.fn(() => Promise.resolve()),
      currentUser: () => Promise.resolve(user),
      onChange: vi.fn(),
    };
    sessions = new TerminalSessions(options);
    return () => options.proxy.stop();
  });

  const start = async () => (await sessions.start({ context, locale: 'de', prompt: 'Hello', size })).session!;

  it('provides the skills before the agent starts and resumes', async () => {
    const provided = vi.mocked(options.provideSkills).mock.invocationCallOrder;
    const { id } = await start();
    expect(provided[0]).toBeLessThan(vi.mocked(adapter.startSession).mock.invocationCallOrder[0]!);
    await sessions.close(id);
    await sessions.resume(id, size, 'de');
    expect(provided).toHaveLength(2);
    expect(provided[1]).toBeLessThan(vi.mocked(adapter.resumeSession).mock.invocationCallOrder[0]!);
  });

  it('starts in the shared folder and resumes with the settings of now', async () => {
    const { id } = await start();
    expect(adapter.startSession).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: id, access: fullAccess, model: 'opus', prompt: 'Hello' }),
    );
    expect(vi.mocked(adapter.startSession).mock.calls[0]![0].instructions).toContain(campaignUuid);
    await sessions.close(id);
    await expect(sessions.list()).resolves.toMatchObject([{ id, title: 'Ember Coast', isRunning: false, run: 1 }]);

    options.select = () => selectedWith({ files: 'off', hasWeb: true });
    await sessions.resume(id, size, 'de');
    expect(adapter.resumeSession).toHaveBeenCalledWith(
      expect.objectContaining({ access: { files: 'off', hasWeb: true } }),
    );
    await expect(sessions.list()).resolves.toMatchObject([{ access: { files: 'off', hasWeb: true } }]);
    await expect(sessions.resume(id, size, 'de')).resolves.toMatchObject({ failure: AgentFailure.Busy });
  });

  it('is busy from the request until the terminal has ended', async () => {
    const starting = start();
    expect(sessions.isBusy).toBe(true);
    const { id } = await starting;
    expect(sessions.isBusy).toBe(true);
    await sessions.close(id);
    expect(sessions.isBusy).toBe(false);

    options.choose = () => AgentFailure.NoAgent;
    await sessions.start({ context, locale: 'en', size });
    expect(sessions.isBusy).toBe(false);
  });

  it('shows and opens a session only for the user who started it', async () => {
    const { id } = await start();
    user = 'bram@example.com';

    await expect(sessions.list()).resolves.toEqual([]);
    await expect(sessions.write(id, 'x')).rejects.toThrow('Unknown session');
  });

  it('keeps a removed session for an undo and deletes it at the next start', async () => {
    const { id } = await start();
    await sessions.remove(id);
    await expect(sessions.list()).resolves.toEqual([]);
    await sessions.restore(id);
    await expect(sessions.list()).resolves.toHaveLength(1);
    await sessions.remove(id);

    await mkdir(join(root, 'agents', 'sessions', 'not-a-session'));
    await new TerminalSessions(options).load();
    await expect(access(join(root, 'agents', 'sessions', id))).rejects.toThrow();
    await expect(access(join(root, 'agents', 'sessions', 'not-a-session'))).resolves.toBeUndefined();
  });

  it('does not put a prompt into the arguments of a command file', async () => {
    options.platform = 'win32';
    options.choose = () => ({ ...selected, program: 'C:\\claude.cmd' });
    await sessions.start({ context, locale: 'en', prompt: '50% & more', size });
    const request = vi.mocked(adapter.startSession).mock.calls[0]![0];

    expect(request.prompt).not.toContain('%');
    expect(request.instructions).toContain('50% & more');
  });

  it.each(['start', 'resume'] as const)(
    'does not %s when the user signs out during the lookup of the campaign',
    async (kind) => {
      const { id } = await start();
      await sessions.close(id);
      vi.clearAllMocks();
      vi.spyOn(console, 'error').mockImplementationOnce(() => undefined);
      const open = vi.spyOn(options.host, 'open');
      options.campaignName = async () => {
        await sessions.closeAll();
        return 'Ember Coast';
      };
      const result =
        kind === 'start' ? sessions.start({ context, locale: 'en', size }) : sessions.resume(id, size, 'en');

      await expect(result).resolves.toMatchObject({ session: null, failure: 'failed' });
      expect(open).not.toHaveBeenCalled();
    },
  );

  it('ends a program that was spawned while the user signed out', async () => {
    const { pty } = fakePty();
    const host = new TerminalHost(
      async () => {
        await sessions.closeAll();
        return pty;
      },
      { onOutput: vi.fn(), onExit: (id) => sessions.ended(id) },
    );
    options.host = host;
    const closeProxy = vi.spyOn(options.proxy, 'close');
    vi.spyOn(console, 'error').mockImplementationOnce(() => undefined);

    await expect(sessions.start({ context, locale: 'en', size })).resolves.toMatchObject({ failure: 'failed' });
    expect(pty.kill).toHaveBeenCalledOnce();
    expect(host.hasRunning).toBe(false);
    expect(closeProxy).toHaveBeenCalled();
    await expect(sessions.list()).resolves.toEqual([]);
  });

  it('uses the settings of the agent also without a campaign', async () => {
    options.campaignName = () => Promise.resolve(null);
    const { session } = await sessions.start({ context: { ...context, campaignId: null }, locale: 'en', size });

    expect(session?.access).toEqual(fullAccess);
  });

  it('refuses to resume when the agent does not support its settings', async () => {
    const { id } = await start();
    await sessions.close(id);
    vi.mocked(adapter.supports).mockReturnValueOnce(false);

    await expect(sessions.resume(id, size, 'en')).resolves.toMatchObject({ failure: AgentFailure.NeedsMacOs });
  });

  it('loads a session that was stored with the access by role', async () => {
    const { id } = await start();
    const stored = JSON.parse(await readFile(options.file, 'utf8')) as object[];
    await writeFile(options.file, JSON.stringify(stored.map((session) => ({ ...session, access: 'files' }))));
    const loaded = new TerminalSessions(options);
    await loaded.load();

    await expect(loaded.list()).resolves.toMatchObject([{ id, access: noAccess }]);
    expect(options.keepOnly).toHaveBeenCalledWith([id]);
  });

  it('reports why no session started', async () => {
    options.choose = () => AgentFailure.NeedsMacOs;
    await expect(sessions.start({ context, locale: 'en', size })).resolves.toMatchObject({ failure: 'needs-mac-os' });

    options.choose = () => selected;
    vi.mocked(adapter.startSession).mockRejectedValueOnce(new Error('no'));
    vi.spyOn(console, 'error').mockImplementationOnce(() => undefined);
    await expect(sessions.start({ context, locale: 'en', size })).resolves.toMatchObject({ failure: 'failed' });
    await expect(sessions.list()).resolves.toEqual([]);
  });
});
