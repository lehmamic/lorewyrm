import { spawnSync } from 'node:child_process';
import { chmod, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import { AgentAccess } from '../../preload/agent-api';
import type { AdapterDependencies, AgentLaunch } from './agent-adapter';
import { createAntigravityAdapter } from './antigravity/antigravity-adapter';
import { createClaudeAdapter } from './claude/claude-adapter';
import { createCodexAdapter } from './codex/codex-adapter';
import { confinedProgram, inSandbox } from './sandbox';
import { sessionId, sessionRequest, temporaryFolder } from './test-dependencies';

let root: string;
let program: string;
let dependencies: AdapterDependencies;

const on = (platform: NodeJS.Platform): AdapterDependencies => ({ ...dependencies, platform });

const codexHome = () => join(root, 'codex');
const antigravityHome = () => join(root, 'antigravity');

beforeEach(async () => {
  root = await temporaryFolder();
  program = join(root, 'tools', 'agent');
  dependencies = {
    platform: 'darwin',
    home: root,
    environment: () => ({ PATH: '/opt/tools', SECRET_OF_THE_USER: 'x', LANG: 'de_CH' }),
  };
  const token = join(antigravityHome(), '.gemini', 'antigravity-cli', 'antigravity-oauth-token-unified');
  await mkdir(dirname(program), { recursive: true });
  await mkdir(codexHome(), { recursive: true });
  await mkdir(dirname(token), { recursive: true });
  await writeFile(program, '#!/bin/bash\ncat "$1"\n');
  await chmod(program, 0o755);
  await writeFile(token, 'token');
});

const expectNoSecret = ({ args }: AgentLaunch) => expect(args.join(' ')).not.toContain('top-secret');

describe('Claude Code', () => {
  it('gives a game master file tools and no shell, and the secret through a private file', async () => {
    const request = await sessionRequest(root, { program, model: 'opus', effort: 'normal', prompt: '--version' });
    const launch = await createClaudeAdapter(dependencies).startSession(request);
    const folder = request.folder.root;

    expect(launch.cwd).toBe(request.folder.workspace);
    expect(launch.args).toEqual([
      '--session-id',
      sessionId,
      '--restricted',
      '--tools=Read,Write,Edit,Glob,Grep',
      '--setting-sources=project',
      `--settings=${folder}/settings.json`,
      '--strict-mcp-config',
      `--mcp-config=${folder}/mcp.json`,
      '--model',
      'opus',
      '--effort',
      'medium',
      '--permission-mode',
      'manual',
      expect.stringMatching(/^--allowedTools=mcp__lorewyrm__get_\*,.*,mcp__lorewyrm-app$/),
      '--append-system-prompt-file',
      `${folder}/instructions.md`,
      '--',
      '--version',
    ]);
    expectNoSecret(launch);
    await expect(readFile(`${folder}/mcp.json`, 'utf8')).resolves.toContain('Bearer top-secret');
    expect(JSON.parse(await readFile(`${folder}/mcp.json`, 'utf8'))).toMatchObject({
      mcpServers: {
        lorewyrm: { url: 'http://127.0.0.1:5000/mcp' },
        'lorewyrm-app': { url: 'http://127.0.0.1:5000/app', headers: { Authorization: 'Bearer top-secret' } },
      },
    });
    expect((await stat(`${folder}/mcp.json`)).mode & 0o777).toBe(0o600);
  });

  it('gives a player no tools, also on Windows', async () => {
    const adapter = createClaudeAdapter(on('win32'));
    const request = await sessionRequest(root, { program, access: AgentAccess.ToolsOnly });

    expect(adapter.supports(AgentAccess.ToolsOnly)).toBe(true);
    expect((await adapter.startSession(request)).args).toContain('--tools=');
  });

  it('resumes a conversation and starts a new one when there was none', async () => {
    const request = await sessionRequest(root, { program });
    const adapter = createClaudeAdapter(dependencies);
    expect((await adapter.resumeSession(request)).args.slice(0, 2)).toEqual(['--session-id', sessionId]);

    await mkdir(join(root, '.claude', 'projects', 'any'), { recursive: true });
    await writeFile(join(root, '.claude', 'projects', 'any', `${sessionId}.jsonl`), '');
    expect((await adapter.resumeSession(request)).args.slice(0, 2)).toEqual(['--resume', sessionId]);
  });

  it('runs a job without files and reads its answer', async () => {
    const adapter = createClaudeAdapter(dependencies);
    const launch = await adapter.job({ ...(await sessionRequest(root, { program })), prompt: 'Summarise.' });

    expect(launch.args).toEqual(
      expect.arrayContaining(['--print', '--no-session-persistence', '--tools=', '--allowedTools=mcp__lorewyrm']),
    );
    expect(launch.stdin).toBe('Summarise.');
    expect(adapter.readJob({ code: 0, out: '{"result":"Done","is_error":false}', error: '' }).text).toBe('Done');
    expect(adapter.readJob({ code: 1, out: '{"result":"Not logged in","is_error":true}', error: '' }).failure).toBe(
      'logged-out',
    );
    expect(adapter.readJob({ code: 1, out: 'You have hit your weekly limit', error: '' }).failure).toBe('used-up');
    expect(adapter.readJob({ code: 0, out: '', error: '' }).failure).toBe('failed');
  });
});

describe('Codex', () => {
  it('starts a game master in the workspace sandbox with its own home', async () => {
    const request = await sessionRequest(root, { program, prompt: 'Hello' });
    const adapter = createCodexAdapter(on('win32'), codexHome());
    const launch = await adapter.startSession(request);

    expect(launch.file).toBe(program);
    expect(launch.args).toEqual(expect.arrayContaining(['--sandbox', 'workspace-write', 'on-request']));
    expect(launch.args).toEqual(
      expect.arrayContaining([
        "mcp_servers.lorewyrm.url='http://127.0.0.1:5000/mcp'",
        "mcp_servers.lorewyrm-app.url='http://127.0.0.1:5000/app'",
        "mcp_servers.lorewyrm-app.bearer_token_env_var='LOREWYRM_AGENT_SECRET'",
        "mcp_servers.lorewyrm-app.default_tools_approval_mode='approve'",
      ]),
    );
    expect(launch.args.join(' ')).not.toContain('mcp_servers.lorewyrm.default_tools_approval_mode');
    expect(launch.args.slice(-2)).toEqual(['--', 'Hello']);
    expect(launch.env).toMatchObject({ CODEX_HOME: codexHome(), LOREWYRM_AGENT_SECRET: 'top-secret' });
    expectNoSecret(launch);
    expect((await adapter.resumeSession(request)).args.slice(0, 2)).toEqual(['resume', '--last']);
  });

  it('runs a player only inside the macOS sandbox', async () => {
    const request = await sessionRequest(root, { program, access: AgentAccess.ToolsOnly });
    const windows = createCodexAdapter(on('win32'), codexHome());
    expect(windows.supports(AgentAccess.ToolsOnly)).toBe(false);
    await expect(windows.startSession(request)).rejects.toThrow('macOS');

    const launch = await createCodexAdapter(dependencies, codexHome()).startSession(request);
    expect(launch.file).toBe('/usr/bin/sandbox-exec');
    expect(launch.args).toEqual(expect.arrayContaining(['features.shell_tool=false', 'read-only']));
    expect(launch.env).not.toHaveProperty('SECRET_OF_THE_USER');
    expectNoSecret(launch);
  });

  it('reads the last message of a job', () => {
    const adapter = createCodexAdapter(dependencies, codexHome());
    const message = (text: string) => JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text } });

    expect(adapter.readJob({ code: 0, out: `${message('a')}\nnoise\n${message('b')}`, error: '' }).text).toBe('b');
    expect(
      adapter.readJob({ code: 1, out: '{"type":"turn.failed","error":{"message":"usage limit"}}', error: '' }).failure,
    ).toBe('used-up');
  });
});

describe('Antigravity', () => {
  it('links the login into a home of the session and confines a player', async () => {
    const request = await sessionRequest(root, { program, access: AgentAccess.ToolsOnly, prompt: 'Hello' });
    const adapter = createAntigravityAdapter(dependencies, antigravityHome());
    const launch = await adapter.startSession(request);
    const plugin = join(request.folder.root, 'agent/.agents/plugins/lorewyrm');

    expect(launch.file).toBe('/usr/bin/sandbox-exec');
    expect(launch.args).toEqual(expect.arrayContaining(['--no-server', '--prompt-interactive=Hello']));
    expect(launch.env.HOME).toBe(request.folder.home);
    await expect(readFile(join(plugin, 'agents/lorewyrm.md'), 'utf8')).resolves.toContain('tools: []');
    expectNoSecret(launch);
    expect((await adapter.resumeSession(request)).args).toContain('--continue');
    expect(createAntigravityAdapter(on('win32'), antigravityHome()).supports(AgentAccess.ToolsOnly)).toBe(false);
  });

  it('denies a game master the private files of the session, but not the drafts', async () => {
    const request = await sessionRequest(root, { program });
    await createAntigravityAdapter(dependencies, antigravityHome()).startSession(request);
    const { root: folder, home, state, workspace } = request.folder;
    const settings = JSON.parse(await readFile(join(folder, 'settings.json'), 'utf8')) as {
      permissions: { allow: string[]; deny: string[] };
    };
    const login = join(antigravityHome(), '.gemini', 'antigravity-cli', 'antigravity-oauth-token-unified');

    expect(settings.permissions.allow).toEqual(['mcp(lorewyrm_lorewyrm-app/*)']);
    await expect(readFile(join(folder, 'agent/.agents/plugins/lorewyrm/mcp_config.json'), 'utf8')).resolves.toContain(
      'http://127.0.0.1:5000/app',
    );
    expect(settings.permissions.deny).toEqual(
      [join(folder, 'agent'), home, state, join(folder, 'settings.json'), login].map((path) => `read_file(${path})`),
    );
    expect(settings.permissions.deny).not.toContain(`read_file(${folder})`);
    expect(settings.permissions.deny).not.toContain(`read_file(${workspace})`);
  });

  it('reads the text of the last answer', () => {
    const step = (text: string) =>
      JSON.stringify({ step_update: { step_type: 'agent_response', step_index: 1, text_delta: text } });
    const result = (status: string) => JSON.stringify({ event: 'result', result: { status, error: 'quota reached' } });
    const adapter = createAntigravityAdapter(dependencies, antigravityHome());

    expect(
      adapter.readJob({ code: 0, out: [step('a'), step('b'), result('SUCCESS')].join('\n'), error: '' }).text,
    ).toBe('ab');
    expect(adapter.readJob({ code: 1, out: result('ERROR'), error: '' }).failure).toBe('used-up');
  });
});

describe('without the app', () => {
  it('leaves the second server and its approval out of every configuration', async () => {
    const mcp = { url: 'http://127.0.0.1:5000/mcp', secret: 'top-secret' };
    const request = await sessionRequest(root, { program, mcp });
    const launches = [
      await createClaudeAdapter(dependencies).job({ ...request, prompt: 'Summarise.' }),
      await createCodexAdapter(dependencies, codexHome()).job({ ...request, prompt: 'Summarise.' }),
      await createAntigravityAdapter(dependencies, antigravityHome()).job({ ...request, prompt: 'Summarise.' }),
    ];
    const files = ['mcp.json', 'settings.json', 'agent/.agents/plugins/lorewyrm/mcp_config.json'];
    const written = await Promise.all(files.map((file) => readFile(join(request.folder.root, file), 'utf8')));

    expect([...launches.flatMap(({ args }) => args), ...written].join('\n')).not.toContain('lorewyrm-app');
  });
});

describe('sandbox', () => {
  it('passes paths only as parameters', () => {
    const { args } = inSandbox(
      { file: '/a"b/agent', folder: '/a"b' },
      [{ name: 'SESSION', path: '/x")(allow default)', kind: 'folder', isWritable: true }],
      [],
    );

    expect(args[1]).not.toContain('/a"b');
    expect(args[1]).not.toContain('/x"');
    expect(args).toContain('SESSION=/x")(allow default)');
  });

  it.runIf(process.platform === 'darwin')('keeps a program away from files outside of its folders', async () => {
    const { folder } = await sessionRequest(root);
    const outside = join(root, 'outside.txt');
    const inside = join(folder.workspace, 'inside.txt');
    await writeFile(outside, 'secret');
    await writeFile(inside, 'mine');
    await writeFile(program, '#!/bin/bash\nread -r line < "$1" && echo "$line"; [[ $line ]]\n');
    const run = (file: string) => {
      const command = inSandbox(
        confinedProgram(program, root),
        [{ name: 'SESSION', path: folder.root, kind: 'folder', isWritable: true }],
        [file],
      );
      return spawnSync(command.file, command.args, { cwd: folder.workspace, encoding: 'utf8' });
    };
    await writeFile(inside, 'mine\n');

    expect(run(inside).stdout).toBe('mine\n');
    expect(run(outside).stdout).toBe('');
    expect(run(outside).stderr).toContain('not permitted');
  });
});
