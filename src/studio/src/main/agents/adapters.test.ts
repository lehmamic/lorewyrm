import { spawnSync } from 'node:child_process';
import { access, chmod, mkdir, readFile, stat, utimes, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { beforeEach, describe, expect, it } from 'vitest';

import type { AgentAccess, AgentFileAccess } from '../../preload/agent-api';
import type { AdapterDependencies, AgentLaunch } from './agent-adapter';
import { noAccess } from './agent-settings';
import { createAntigravityAdapter } from './antigravity/antigravity-adapter';
import { createClaudeAdapter } from './claude/claude-adapter';
import { createCodexAdapter } from './codex/codex-adapter';
import { confinedProgram, inSandbox, listedWorkspace } from './sandbox';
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
  it('gives file tools and no shell, and the secret through a private file', async () => {
    const request = await sessionRequest(root, { program, model: 'opus', effort: 'normal', prompt: '--version' });
    const launch = await createClaudeAdapter(dependencies).startSession(request);
    const folder = request.folder.root;

    expect(launch.cwd).toBe(request.folder.workspace);
    expect(launch.args).toEqual([
      '--session-id',
      sessionId,
      '--tools=Read,Glob,Grep,Write,Edit',
      '--setting-sources=',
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

  it('has no tools without access, also on Windows', async () => {
    const adapter = createClaudeAdapter(on('win32'));
    const request = await sessionRequest(root, { program, access: noAccess });

    expect(adapter.supports(noAccess)).toBe(true);
    expect((await adapter.startSession(request)).args).toEqual(expect.arrayContaining(['--restricted', '--tools=']));
  });

  it.each<[AgentFileAccess, boolean, string]>([
    ['off', true, 'WebSearch,WebFetch'],
    ['read', false, 'Read,Glob,Grep'],
    ['read', true, 'Read,Glob,Grep,WebSearch,WebFetch'],
    ['write', true, 'Read,Glob,Grep,Write,Edit,WebSearch,WebFetch'],
  ])('with files %s and web %s offers exactly %s and still asks', async (files, hasWeb, tools) => {
    const request = await sessionRequest(root, { program, access: { files, hasWeb } });
    const { args, env } = await createClaudeAdapter(dependencies).startSession(request);

    expect(args).toContain(`--tools=${tools}`);
    expect(args.includes('--restricted')).toBe(files === 'off');
    expect(args).toEqual(expect.arrayContaining(['--setting-sources=', '--strict-mcp-config', 'manual']));
    expect(args.find((argument) => argument.startsWith('--allowedTools'))).not.toMatch(/Read|Web/);
    expect(env.CLAUDE_CODE_DISABLE_CLAUDE_MDS).toBe('1');
  });

  it('keeps the files of the Studio and instructions for other sessions out of reach', async () => {
    const request = await sessionRequest(root, { program });
    await createClaudeAdapter(dependencies).startSession(request);
    const settings = await readFile(join(request.folder.root, 'settings.json'), 'utf8');

    expect(settings).toContain(`"Read(/${join(root, 'agents')}/**)"`);
    expect(settings).toContain(`"Edit(/${join(root, 'workspace', 'AGENTS.md')})"`);
    expect(settings).not.toContain(`"Read(/${join(root, 'workspace')}`);
  });

  it('writes the paths of Windows as its rules expect them', async () => {
    const request = await sessionRequest(root, { program });
    const folder = { ...request.folder, privatePaths: ['C:\\Users\\mira\\agents'] };
    await createClaudeAdapter(on('win32')).startSession({ ...request, folder });

    await expect(readFile(join(folder.root, 'settings.json'), 'utf8')).resolves.toContain(
      '"Read(//c/Users/mira/agents/**)"',
    );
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
  it('starts with files in the workspace sandbox with its own home', async () => {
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
    expect(launch.args.join(' ')).toContain('sandbox_workspace_write.network_access=false');
  });

  it('runs without files only inside the macOS sandbox', async () => {
    const request = await sessionRequest(root, { program, access: noAccess });
    const windows = createCodexAdapter(on('win32'), codexHome());
    expect(windows.supports(noAccess)).toBe(false);
    await expect(windows.startSession(request)).rejects.toThrow('macOS');

    const launch = await createCodexAdapter(dependencies, codexHome()).startSession(request);
    expect(launch.file).toBe('/usr/bin/sandbox-exec');
    expect(launch.args).toEqual(expect.arrayContaining(['features.shell_tool=false', 'read-only']));
    expect(launch.env).not.toHaveProperty('SECRET_OF_THE_USER');
    expectNoSecret(launch);
  });

  it.each<[AgentAccess, string]>([
    [noAccess, 'disabled'],
    [{ files: 'off', hasWeb: true }, 'live'],
    [{ files: 'read', hasWeb: false }, 'disabled'],
    [{ files: 'read', hasWeb: true }, 'live'],
    [{ files: 'write', hasWeb: false }, 'disabled'],
    [{ files: 'write', hasWeb: true }, 'live'],
  ])('maps %o to sandbox, approvals and web', async (access, web) => {
    const request = await sessionRequest(root, { program, access });
    const { file, args } = await createCodexAdapter(dependencies, codexHome()).startSession(request);
    const sandbox = args[args.indexOf('--sandbox') + 1];

    expect(file === '/usr/bin/sandbox-exec').toBe(access.files === 'off');
    expect(sandbox).toBe(access.files === 'write' ? 'workspace-write' : 'read-only');
    expect(args.includes('on-request')).toBe(access.files === 'write');
    expect(args.includes('approval_policy.granular.sandbox_approval=false')).toBe(access.files === 'read');
    expect(args.includes('approval_policy.granular.mcp_elicitations=true')).toBe(access.files === 'read');
    expect(args.includes('features.shell_tool=false')).toBe(access.files === 'off');
    expect(args).toEqual(
      expect.arrayContaining([`web_search='${web}'`, 'features.browser_use=false', 'project_root_markers=[]']),
    );
  });

  it('passes the instructions in a profile, writes nothing into the workspace and tidies up', async () => {
    const instructions = 'Say "hi"\nto C:\\x\u007f\u0007';
    const request = await sessionRequest(root, { program, instructions });
    const adapter = createCodexAdapter(dependencies, codexHome());
    const { args } = await adapter.startSession(request);
    const profile = join(codexHome(), `${sessionId}.config.toml`);
    const other = join(codexHome(), 'mine.config.toml');
    await writeFile(other, '');

    expect(args[args.indexOf('--profile') + 1]).toBe(sessionId);
    await expect(readFile(profile, 'utf8')).resolves.toContain(
      'developer_instructions = "Say \\"hi\\"\\nto C:\\\\x\\u007f\\u0007',
    );
    await expect(access(join(request.folder.workspace, 'AGENTS.md'))).rejects.toThrow();
    await adapter.keepOnly!([sessionId]);
    await expect(access(profile)).resolves.toBeUndefined();
    await adapter.keepOnly!([]);
    await expect(access(profile)).rejects.toThrow();
    await expect(access(other)).resolves.toBeUndefined();
  });

  describe('in the shared workspace', () => {
    const rollouts = () => join(codexHome(), 'sessions', '2026', '12', '22');
    const conversation = (digit: string) => `${digit.repeat(8)}-1111-7111-8111-111111111111`;

    async function writeRollout(digit: string, id: string, minute: number, source: unknown = 'cli') {
      const file = join(rollouts(), `rollout-2026-12-22T08-00-00-${conversation(digit)}.jsonl`);
      const text = `Instructions\n\nSession of Lorewyrm Studio: ${id}`;
      const lines = [
        { type: 'session_meta', payload: { source } },
        { type: 'response_item', payload: { role: 'developer', content: [{ type: 'input_text', text }] } },
      ];
      await mkdir(rollouts(), { recursive: true });
      await writeFile(file, lines.map((line) => JSON.stringify(line)).join('\n'));
      await utimes(file, minute * 60, minute * 60);
    }

    it('resumes the newest conversation of the session and never that of another one', async () => {
      const otherId = '2222222e-6d2a-4b7e-9f60-2f3a4c5d6e7f';
      await writeRollout('a', sessionId, 1);
      await writeRollout('b', sessionId, 2);
      await writeRollout('c', sessionId, 3, { subagent: 'review' });
      await writeRollout('d', otherId, 4);
      const request = await sessionRequest(root, { program });
      const adapter = createCodexAdapter(dependencies, codexHome());

      expect((await adapter.resumeSession(request)).args.slice(0, 2)).toEqual(['resume', conversation('b')]);
      const other = await adapter.resumeSession({ ...request, sessionId: otherId });
      expect(other.args.slice(0, 2)).toEqual(['resume', conversation('d')]);
    });

    it('starts a new conversation when none is found', async () => {
      const request = await sessionRequest(root, { program });
      const { args } = await createCodexAdapter(dependencies, codexHome()).resumeSession(request);

      expect(args).not.toContain('resume');
      expect(args).not.toContain('--last');
    });
  });

  it('resumes the last conversation of a session that has a workspace of its own', async () => {
    await mkdir(join(root, 'agents', 'sessions', sessionId, 'workspace'), { recursive: true });
    const request = await sessionRequest(root, { program });
    const { args } = await createCodexAdapter(dependencies, codexHome()).resumeSession(request);

    expect(args.slice(0, 2)).toEqual(['resume', '--last']);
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
  it('links the login into a home of the session and confines it without files', async () => {
    const request = await sessionRequest(root, { program, access: noAccess, prompt: 'Hello' });
    const adapter = createAntigravityAdapter(dependencies, antigravityHome());
    const launch = await adapter.startSession(request);
    const plugin = join(request.folder.root, 'agent/.agents/plugins/lorewyrm');

    expect(launch.file).toBe('/usr/bin/sandbox-exec');
    expect(launch.args).toEqual(expect.arrayContaining(['--no-server', '--prompt-interactive=Hello']));
    expect(launch.env.HOME).toBe(request.folder.home);
    await expect(readFile(join(plugin, 'agents/lorewyrm.md'), 'utf8')).resolves.toContain('tools: []');
    expectNoSecret(launch);
    expect((await adapter.resumeSession(request)).args).toContain('--continue');
    expect(createAntigravityAdapter(on('win32'), antigravityHome()).supports(noAccess)).toBe(false);
    expect(createAntigravityAdapter(on('win32'), antigravityHome()).supports({ files: 'read', hasWeb: false })).toBe(
      true,
    );
  });

  it.each<[AgentFileAccess, boolean, string]>([
    ['off', false, 'tools: []'],
    ['off', true, 'tools: [search_web, read_url_content]'],
    ['read', false, 'tools: [read_file, find_by_name, grep_search, list_dir]'],
    ['read', true, 'tools: [read_file, find_by_name, grep_search, list_dir, search_web, read_url_content]'],
    ['write', false, 'tools: [read_file, find_by_name, grep_search, list_dir, edit_file, write_file]'],
    [
      'write',
      true,
      'tools: [read_file, find_by_name, grep_search, list_dir, edit_file, write_file, search_web, read_url_content]',
    ],
  ])('with files %s and web %s lists exactly %s and denies the rest', async (files, hasWeb, tools) => {
    const request = await sessionRequest(root, { program, access: { files, hasWeb } });
    const { file } = await createAntigravityAdapter(dependencies, antigravityHome()).startSession(request);
    const folder = request.folder.root;
    const agent = await readFile(join(folder, 'agent/.agents/plugins/lorewyrm/agents/lorewyrm.md'), 'utf8');
    const settings = JSON.parse(await readFile(join(folder, 'settings.json'), 'utf8')) as {
      agentMode: string;
      toolPermission: string;
      permissions: { allow: string[]; deny: string[] };
    };
    const { deny } = settings.permissions;

    expect(file === '/usr/bin/sandbox-exec').toBe(files === 'off');
    expect(agent.split('\n')).toContain(tools);
    expect(settings).toMatchObject({ agentMode: '', toolPermission: 'request-review' });
    expect(settings.permissions.allow).toEqual(['mcp(lorewyrm_lorewyrm-app/*)']);
    expect(deny).toEqual(expect.arrayContaining(['command(*)', `read_file(${join(root, 'agents')})`]));
    expect(deny.includes('read_url(*)')).toBe(!hasWeb);
    expect(deny.includes('write_file(*)')).toBe(files !== 'write');
    expect(deny.includes(`write_file(${join(request.folder.workspace, 'AGENTS.md')})`)).toBe(files === 'write');
    expect(deny).not.toContain(`read_file(${request.folder.workspace})`);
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
    const inside = join(folder.state, 'inside.txt');
    const shared = join(folder.workspace, 'shared.txt');
    await writeFile(shared, 'secret\n');
    await writeFile(outside, 'secret');
    await writeFile(inside, 'mine');
    await writeFile(program, '#!/bin/bash\nread -r line < "$1" && echo "$line"; [[ $line ]]\n');
    const run = (file: string) => {
      const command = inSandbox(
        confinedProgram(program, root),
        [{ name: 'SESSION', path: folder.root, kind: 'folder', isWritable: true }, listedWorkspace(folder.workspace)],
        [file],
      );
      return spawnSync(command.file, command.args, { cwd: folder.workspace, encoding: 'utf8' });
    };
    await writeFile(inside, 'mine\n');

    expect(run(inside).stdout).toBe('mine\n');
    expect(run(outside).stdout).toBe('');
    expect(run(shared).stdout).toBe('');
    expect(run(outside).stderr).toContain('not permitted');
  });
});
