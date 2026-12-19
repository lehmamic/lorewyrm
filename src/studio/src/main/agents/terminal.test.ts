import { access, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AgentAccess, AgentFailure, AgentId, type AgentViewContext } from '../../preload/agent-api';
import type { AgentAdapter, SessionRequest } from './agent-adapter';
import { isViewContext, lookUpRole } from './agent-context';
import { describeContext } from './agent-instructions';
import { McpProxy } from './mcp-proxy';
import { SessionFolders } from './session-folders';
import { type Pty, TerminalHost } from './terminal-host';
import { type SelectedAgent, TerminalSessions, type TerminalSessionsOptions } from './terminal-sessions';
import { temporaryFolder } from './test-dependencies';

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

describe('lookUpRole', () => {
  const role = (data: unknown) => lookUpRole(() => Promise.resolve(data), campaignId);

  it('gives files only to a game master of the campaign', async () => {
    await expect(role({ data: { campaign: { name: 'Ember', viewerRole: 'GAME_MASTER' } } })).resolves.toEqual({
      access: AgentAccess.Files,
      campaignName: 'Ember',
    });
    await expect(role({ data: { campaign: { name: 'Ember', viewerRole: 'PLAYER' } } })).resolves.toMatchObject({
      access: AgentAccess.ToolsOnly,
    });
    await expect(role({ data: { campaign: null } })).resolves.toMatchObject({ access: AgentAccess.ToolsOnly });
    await expect(lookUpRole(() => Promise.reject(new Error('offline')), campaignId)).resolves.toMatchObject({
      access: AgentAccess.ToolsOnly,
    });
    await expect(lookUpRole(vi.fn(), null)).resolves.toMatchObject({ access: AgentAccess.ToolsOnly });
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
  let role: AgentAccess;
  const launch = (request: SessionRequest) =>
    Promise.resolve({ file: 'x', args: [], cwd: request.folder.workspace, env: {} });
  const adapter = {
    id: AgentId.Claude,
    supports: vi.fn(() => true),
    startSession: vi.fn(launch),
    resumeSession: vi.fn(launch),
  } as unknown as AgentAdapter;
  const selected: SelectedAgent = {
    adapter,
    program: '/opt/claude',
    settings: { id: AgentId.Claude, isEnabled: true, model: 'opus' },
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    root = await temporaryFolder();
    user = 'mira@example.com';
    role = AgentAccess.Files;
    const host = new TerminalHost(() => Promise.resolve(fakePty().pty), {
      onOutput: vi.fn(),
      onExit: (id) => sessions.ended(id),
    });
    options = {
      file: join(root, 'sessions.json'),
      platform: 'darwin',
      folders: new SessionFolders(join(root, 'sessions')),
      proxy: new McpProxy({ apiUrl: 'http://127.0.0.1:9', accessToken: () => Promise.resolve(null) }),
      host,
      choose: () => selected,
      select: () => selected,
      roleIn: () => Promise.resolve({ access: role, campaignName: 'Ember Coast' }),
      currentUser: () => Promise.resolve(user),
      onChange: vi.fn(),
    };
    sessions = new TerminalSessions(options);
    return () => options.proxy.stop();
  });

  const start = async () => (await sessions.start({ context, locale: 'de', prompt: 'Hello', size })).session!;

  it('starts in its own folder and resumes with the role of now', async () => {
    const { id } = await start();
    expect(adapter.startSession).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: id, access: 'files', model: 'opus', prompt: 'Hello' }),
    );
    expect(vi.mocked(adapter.startSession).mock.calls[0]![0].instructions).toContain(campaignUuid);
    await sessions.close(id);
    await expect(sessions.list()).resolves.toMatchObject([{ id, title: 'Ember Coast', isRunning: false, run: 1 }]);

    role = AgentAccess.ToolsOnly;
    await sessions.resume(id, size, 'de');
    expect(adapter.resumeSession).toHaveBeenCalledWith(expect.objectContaining({ access: 'tools-only' }));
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

    await mkdir(join(root, 'sessions', 'not-a-session'));
    await new TerminalSessions(options).load();
    await expect(access(join(root, 'sessions', id))).rejects.toThrow();
    await expect(access(join(root, 'sessions', 'not-a-session'))).resolves.toBeUndefined();
  });

  it('does not put a prompt into the arguments of a command file', async () => {
    options.platform = 'win32';
    options.choose = () => ({ ...selected, program: 'C:\\claude.cmd' });
    await sessions.start({ context, locale: 'en', prompt: '50% & more', size });
    const request = vi.mocked(adapter.startSession).mock.calls[0]![0];

    expect(request.prompt).not.toContain('%');
    expect(request.instructions).toContain('50% & more');
  });

  it.each(['start', 'resume'] as const)('does not %s when the user signs out during the role lookup', async (kind) => {
    const { id } = await start();
    await sessions.close(id);
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementationOnce(() => undefined);
    const open = vi.spyOn(options.host, 'open');
    options.roleIn = async () => {
      await sessions.closeAll();
      return { access: role, campaignName: 'Ember Coast' };
    };
    const result = kind === 'start' ? sessions.start({ context, locale: 'en', size }) : sessions.resume(id, size, 'en');

    await expect(result).resolves.toMatchObject({ session: null, failure: 'failed' });
    expect(open).not.toHaveBeenCalled();
  });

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
