import { spawnSync } from 'node:child_process';
import {
  access,
  chmod,
  mkdir,
  readdir,
  readFile,
  realpath,
  rm,
  stat,
  symlink,
  utimes,
  writeFile,
} from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { AgentAccess, AgentFileAccess } from '../../preload/agent-api';
import type { AdapterDependencies, AgentLaunch } from './agent-adapter';
import { noAccess } from './agent-settings';
import { createAntigravityAdapter } from './antigravity/antigravity-adapter';
import { createClaudeAdapter } from './claude/claude-adapter';
import { ClaudeSkillPlugin } from './claude/claude-skill-plugin';
import { createCodexAdapter } from './codex/codex-adapter';
import { confinedProgram, inSandbox, listedWorkspace, readableSkills } from './sandbox';
import { sessionId, sessionRequest, temporaryFolder } from './test-dependencies';

let root: string;
let program: string;
let dependencies: AdapterDependencies;

const on = (platform: NodeJS.Platform): AdapterDependencies => ({ ...dependencies, platform });

const claudeAdapter = (platform = dependencies) =>
  createClaudeAdapter(platform, new ClaudeSkillPlugin(join(root, 'agent-plugin'), join(root, 'workspace')));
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
  await mkdir(join(root, 'workspace', '.claude', 'skills'), { recursive: true });
});

const expectNoSecret = ({ args }: AgentLaunch) => expect(args.join(' ')).not.toContain('top-secret');

describe('Claude Code', () => {
  it('gives file tools and no shell, and the secret through a private file', async () => {
    const request = await sessionRequest(root, { program, model: 'opus', effort: 'normal', prompt: '--version' });
    const launch = await claudeAdapter().startSession(request);
    const folder = request.folder.root;

    expect(launch.cwd).toBe(request.folder.workspace);
    expect(launch.args).toEqual([
      '--session-id',
      sessionId,
      '--tools=Read,Glob,Grep,Write,Edit,Skill',
      '--plugin-dir',
      join(root, 'agent-plugin'),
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

  it('has only skills without access, also on Windows', async () => {
    const adapter = claudeAdapter(on('win32'));
    const request = await sessionRequest(root, { program, access: noAccess });

    expect(adapter.supports(noAccess)).toBe(true);
    expect((await adapter.startSession(request)).args).toEqual(
      expect.arrayContaining(['--restricted', '--tools=Skill']),
    );
  });

  it.each<[AgentFileAccess, boolean, string]>([
    ['off', true, 'WebSearch,WebFetch,Skill'],
    ['read', false, 'Read,Glob,Grep,Skill'],
    ['read', true, 'Read,Glob,Grep,WebSearch,WebFetch,Skill'],
    ['write', true, 'Read,Glob,Grep,Write,Edit,WebSearch,WebFetch,Skill'],
  ])('with files %s and web %s offers exactly %s and still asks', async (files, hasWeb, tools) => {
    const request = await sessionRequest(root, { program, access: { files, hasWeb } });
    const { args, env } = await claudeAdapter().startSession(request);

    expect(args).toContain(`--tools=${tools}`);
    expect(args.includes('--restricted')).toBe(files === 'off');
    expect(args).toEqual(expect.arrayContaining(['--setting-sources=', '--strict-mcp-config', 'manual']));
    expect(args.find((argument) => argument.startsWith('--allowedTools'))).not.toMatch(/Read|Web/);
    expect(env.CLAUDE_CODE_DISABLE_CLAUDE_MDS).toBe('1');
  });

  it('keeps the files of the Studio and instructions for other sessions out of reach', async () => {
    const request = await sessionRequest(root, { program });
    await claudeAdapter().startSession(request);
    const settings = await readFile(join(request.folder.root, 'settings.json'), 'utf8');

    expect(settings).toContain(`"Read(/${join(root, 'agents')}/**)"`);
    expect(settings).toContain(`"Edit(/${join(root, 'agent-plugin')}/**)"`);
    expect(settings).not.toContain(`Read(/${join(root, 'agent-plugin')}/**)`);
    expect(settings).toContain(`"Edit(/${join(root, 'workspace', 'AGENTS.md')})"`);
    expect(settings).toContain(`"Edit(/${join(root, 'workspace', '.claude')}/**)"`);
    expect((JSON.parse(settings) as { permissions: { deny: string[] } }).permissions.deny.join()).not.toContain(
      `Read(/${join(root, 'workspace')}`,
    );
  });

  it('loads the skills of the workspace through a plugin and nothing else of a skill runs', async () => {
    const skills = join(root, 'workspace', '.claude', 'skills');
    const request = await sessionRequest(root, { program });
    await mkdir(join(root, 'agent-plugin'), { recursive: true });
    await symlink(root, join(root, 'agent-plugin', 'skills'));
    await claudeAdapter().startSession(request);
    await claudeAdapter().startSession(request);

    await expect(realpath(join(root, 'agent-plugin', 'skills'))).resolves.toBe(skills);
    await expect(readFile(join(root, 'agent-plugin', '.claude-plugin', 'plugin.json'), 'utf8')).resolves.toContain(
      '"name":"lorewyrm"',
    );
    expect(JSON.parse(await readFile(join(request.folder.root, 'settings.json'), 'utf8'))).toMatchObject({
      disableBundledSkills: true,
      disableSkillShellExecution: true,
      permissions: { allow: [`Read(/${join(root, 'agent-plugin', 'skills')}/**)`, `Read(/${skills}/**)`] },
    });
  });

  it('removes what a session left in the plugin, but never what is behind a link', async () => {
    const plugin = join(root, 'agent-plugin');
    const skill = join(root, 'workspace', '.claude', 'skills', 'mine', 'SKILL.md');
    const outside = join(root, 'outside', 'keep.md');
    for (const file of [skill, outside, join(plugin, 'commands', 'x.md'), join(plugin, '.claude-plugin', 'x.json')]) {
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, 'text');
    }
    await symlink(dirname(outside), join(plugin, 'agents'));
    const start = async () => claudeAdapter().startSession(await sessionRequest(root, { program }));
    await start();
    await start();

    expect((await readdir(plugin)).sort()).toEqual(['.claude-plugin', 'skills']);
    await expect(readdir(join(plugin, '.claude-plugin'))).resolves.toEqual(['plugin.json']);

    await rm(join(plugin, '.claude-plugin'), { recursive: true });
    await symlink(dirname(outside), join(plugin, '.claude-plugin'));
    await start();
    await expect(readdir(join(plugin, '.claude-plugin'))).resolves.toEqual(['plugin.json']);
    await expect(readdir(dirname(outside))).resolves.toEqual(['keep.md']);
    await expect(readFile(skill, 'utf8')).resolves.toBe('text');
  });

  it('starts without skills when their folder is missing', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await rm(join(root, 'workspace', '.claude'), { recursive: true });
    const { args } = await claudeAdapter().startSession(await sessionRequest(root, { program }));

    expect(args).toContain('--tools=Read,Glob,Grep,Write,Edit');
    expect(args).not.toContain('--plugin-dir');
    expect(error).toHaveBeenCalledOnce();
    error.mockRestore();
  });

  it('writes the paths of Windows as its rules expect them', async () => {
    const request = await sessionRequest(root, { program });
    const folder = { ...request.folder, privatePaths: ['C:\\Users\\mira\\agents'] };
    await claudeAdapter(on('win32')).startSession({ ...request, folder });

    await expect(readFile(join(folder.root, 'settings.json'), 'utf8')).resolves.toContain(
      '"Read(//c/Users/mira/agents/**)"',
    );
  });

  it('resumes a conversation and starts a new one when there was none', async () => {
    const request = await sessionRequest(root, { program });
    const adapter = claudeAdapter();
    expect((await adapter.resumeSession(request)).args.slice(0, 2)).toEqual(['--session-id', sessionId]);

    await mkdir(join(root, '.claude', 'projects', 'any'), { recursive: true });
    await writeFile(join(root, '.claude', 'projects', 'any', `${sessionId}.jsonl`), '');
    expect((await adapter.resumeSession(request)).args.slice(0, 2)).toEqual(['--resume', sessionId]);
  });

  it('runs a job without files and reads its answer', async () => {
    const adapter = claudeAdapter();
    const launch = await adapter.job({ ...(await sessionRequest(root, { program })), prompt: 'Summarise.' });

    expect(launch.args).toEqual(
      expect.arrayContaining(['--print', '--no-session-persistence', '--tools=', '--allowedTools=mcp__lorewyrm']),
    );
    expect(launch.args).not.toContain('--plugin-dir');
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

  it('lists the skills of the workspace, but hides the bundled and the personal ones', async () => {
    const personal = join(root, '.agents', 'skills');
    const linked = join(root, 'elsewhere', 'linked');
    for (const folder of [join(personal, 'mine'), join(personal, 'group', 'nested'), linked]) {
      await mkdir(folder, { recursive: true });
      await writeFile(join(folder, 'SKILL.md'), '');
    }
    await symlink(linked, join(personal, 'linked'));
    await symlink(personal, join(personal, 'group', 'loop'));
    const adapter = createCodexAdapter(dependencies, codexHome());
    const profile = () => readFile(join(codexHome(), `${sessionId}.config.toml`), 'utf8');
    const { args } = await adapter.startSession(await sessionRequest(root, { program }));

    expect(args).toContain('skills.bundled.enabled=false');
    expect(args.join(' ')).not.toContain('include_instructions');
    const hidden = [...(await profile()).matchAll(/\[\[skills\.config\]\]\npath = "(.*)"\nenabled = false\n/g)];
    expect(hidden.map(([, path]) => path)).toEqual(
      [
        join(personal, 'mine', 'SKILL.md'),
        join(personal, 'group', 'nested', 'SKILL.md'),
        join(linked, 'SKILL.md'),
      ].sort(),
    );

    await adapter.startSession(await sessionRequest(root, { program, access: noAccess }));
    await expect(profile()).resolves.not.toContain('skills.config');
  });

  it('keeps a personal skill that the person linked into the workspace', async () => {
    const personal = join(root, '.agents', 'skills');
    const shared = join(root, 'workspace', '.agents', 'skills');
    for (const name of ['mine', 'shared']) {
      await mkdir(join(personal, name), { recursive: true });
      await writeFile(join(personal, name, 'SKILL.md'), '');
    }
    await mkdir(shared, { recursive: true });
    await symlink(join(personal, 'shared'), join(shared, 'shared'));
    await createCodexAdapter(dependencies, codexHome()).startSession(await sessionRequest(root, { program }));
    const profile = await readFile(join(codexHome(), `${sessionId}.config.toml`), 'utf8');

    expect(profile).toContain(join(personal, 'mine', 'SKILL.md'));
    expect(profile).not.toContain(join(personal, 'shared', 'SKILL.md'));
  });

  it('finds the skills of the workspace in the home of the session when it runs without files', async () => {
    const request = await sessionRequest(root, { program, access: noAccess });
    const skills = join(request.folder.workspace, '.agents', 'skills');
    await mkdir(skills, { recursive: true });
    const adapter = createCodexAdapter(dependencies, codexHome());
    await adapter.startSession(request);
    await adapter.startSession(request);

    await expect(realpath(join(request.folder.home, '.agents', 'skills'))).resolves.toBe(skills);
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
    expect(deny.includes(`write_file(${join(root, 'agent-plugin')})`)).toBe(files === 'write');
    expect(deny).not.toContain(`read_file(${join(root, 'agent-plugin')})`);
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
      await claudeAdapter().job({ ...request, prompt: 'Summarise.' }),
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

  it('opens the skills of the workspace for sessions, but not for jobs', async () => {
    const request = await sessionRequest(root, { program, access: noAccess });
    const skills = `SKILLS=${join(request.folder.workspace, '.agents', 'skills')}`;
    for (const adapter of [
      createCodexAdapter(dependencies, codexHome()),
      createAntigravityAdapter(dependencies, antigravityHome()),
    ]) {
      expect((await adapter.startSession(request)).args).toContain(skills);
      expect((await adapter.job({ ...request, prompt: 'Summarise.' })).args).not.toContain(skills);
    }
  });

  it.runIf(process.platform === 'darwin')('keeps a program away from files outside of its folders', async () => {
    const { folder } = await sessionRequest(root);
    const outside = join(root, 'outside.txt');
    const inside = join(folder.state, 'inside.txt');
    const shared = join(folder.workspace, 'shared.txt');
    const skill = join(folder.workspace, '.agents', 'skills', 'any', 'SKILL.md');
    await mkdir(dirname(skill), { recursive: true });
    await writeFile(skill, 'skill\n');
    await writeFile(shared, 'secret\n');
    await writeFile(outside, 'secret');
    await writeFile(inside, 'mine');
    await writeFile(program, '#!/bin/bash\nread -r line < "$1" && echo "$line"; [[ $line ]]\n');
    const run = (file: string) => {
      const command = inSandbox(
        confinedProgram(program, root),
        [
          { name: 'SESSION', path: folder.root, kind: 'folder', isWritable: true },
          listedWorkspace(folder.workspace),
          readableSkills(folder.workspace),
        ],
        [file],
      );
      return spawnSync(command.file, command.args, { cwd: folder.workspace, encoding: 'utf8' });
    };
    await writeFile(inside, 'mine\n');

    expect(run(inside).stdout).toBe('mine\n');
    expect(run(skill).stdout).toBe('skill\n');
    expect(run(outside).stdout).toBe('');
    expect(run(shared).stdout).toBe('');
    expect(run(outside).stderr).toContain('not permitted');
  });
});

describe('the pictures of Codex', () => {
  const switchedOn = 'features.image_generation=true';
  const switchedOff = 'features.image_generation=false';
  const thread = '01999999-aaaa-bbbb-cccc-0123456789ab';
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

  const codex = () => createCodexAdapter(dependencies, codexHome());
  const images = () => codex().images!;
  const pictures = () => join(codexHome(), 'generated_images');
  const folderOf = (id = thread) => join(pictures(), id);

  const events = (...more: object[]) =>
    [{ type: 'thread.started', thread_id: thread }, ...more].map((event) => JSON.stringify(event)).join('\n');
  const message = (text: string) => ({ type: 'item.completed', item: { type: 'agent_message', text } });
  const ended = (out: string, code: number | null = 0, error = '') => ({ code, out, error });

  async function draw(content: Buffer | Uint8Array = png, id = thread) {
    await mkdir(folderOf(id), { recursive: true });
    await writeFile(join(folderOf(id), 'call.png'), content);
  }

  it('are on only in the job that makes one, which has no server', async () => {
    const request = await sessionRequest(root, { program });
    const picture = { program, folder: request.folder, instructions: 'Draw.' };
    const launch = await images().launch({ ...picture, prompt: 'A lamp keeper' });

    expect(launch.file).toBe('/usr/bin/sandbox-exec');
    expect(launch.stdin).toBe('A lamp keeper');
    expect(launch.args).toContain(switchedOn);
    expect(launch.args).not.toContain(switchedOff);
    expect(launch.args).toEqual(
      expect.arrayContaining(['features.shell_tool=false', 'features.view_image=false', "web_search='disabled'"]),
    );
    expect(launch.args.join(' ')).not.toContain('mcp_servers');

    const text = await codex().job({ ...picture, prompt: 'Summarise' });
    expect(text.args).toContain(switchedOff);
    expect(text.args).not.toContain(switchedOn);
  });

  it.each<[AgentFileAccess]>([['off'], ['read'], ['write']])('are off in a session with files %s', async (files) => {
    const request = await sessionRequest(root, { program, access: { files, hasWeb: false } });

    for (const launch of [await codex().startSession(request), await codex().resumeSession(request)]) {
      expect(launch.args).toContain(switchedOff);
      expect(launch.args).not.toContain(switchedOn);
    }
  });

  it('are read from the folder of the thread', async () => {
    await draw();

    await expect(images().read(ended(events(message('Done.'))))).resolves.toEqual({
      image: new Uint8Array(png),
      failure: null,
    });
  });

  it.each([
    ['a text only', ended(events(message('I cannot draw.'))), 'no-image'],
    ['a used up quota in the answer', ended(events(message("You've hit your usage limit."))), 'used-up'],
    ['a used up quota', ended(events({ type: 'turn.failed', error: { message: 'usage limit' } }), 1), 'used-up'],
    ['no login', ended('', 1, 'Error: Not logged in'), 'logged-out'],
    ['an error', ended(events({ type: 'turn.failed', error: { message: 'boom' } }), 1), 'failed'],
    ['a crash', ended('', null), 'failed'],
  ])('explain %s', async (_name, end, failure) => {
    await expect(images().read(end)).resolves.toEqual({ image: null, failure });
  });

  it('are not looked for under a thread id that is a path', async () => {
    await mkdir(pictures(), { recursive: true });
    await mkdir(join(codexHome(), 'mine'));
    await writeFile(join(codexHome(), 'mine', 'call.png'), png);
    const end = ended(JSON.stringify({ type: 'thread.started', thread_id: '../mine' }));

    await expect(images().read(end)).resolves.toMatchObject({ failure: 'no-image' });
    await images().clear(end);
    await expect(access(join(codexHome(), 'mine', 'call.png'))).resolves.toBeUndefined();
  });

  it('are never read or removed through a link', async () => {
    const elsewhere = join(root, 'elsewhere');
    await mkdir(join(elsewhere, thread), { recursive: true });
    await writeFile(join(elsewhere, thread, 'call.png'), png);
    const end = ended(events());
    const expectUntouched = async () => {
      await expect(images().read(end)).resolves.toMatchObject({ failure: 'no-image' });
      await images().clear(end);
      await expect(access(join(elsewhere, thread, 'call.png'))).resolves.toBeUndefined();
    };

    await mkdir(folderOf(), { recursive: true });
    await symlink(join(elsewhere, thread, 'call.png'), join(folderOf(), 'call.png'));
    await expect(images().read(end)).resolves.toMatchObject({ failure: 'no-image' });

    await rm(folderOf(), { recursive: true });
    await symlink(join(elsewhere, thread), folderOf());
    await expectUntouched();

    await rm(pictures(), { recursive: true });
    await symlink(elsewhere, pictures());
    await expectUntouched();
  });

  it('are only accepted as a PNG of at most 20 MB', async () => {
    const end = ended(events());
    await draw(Buffer.from('<svg/>'));
    await expect(images().read(end)).resolves.toMatchObject({ failure: 'no-image' });

    await draw(Buffer.concat([png, Buffer.alloc(20 * 1024 * 1024)]));
    await expect(images().read(end)).resolves.toMatchObject({ failure: 'no-image' });
  });

  it('are removed with their folder, and no other', async () => {
    const other = '02999999-aaaa-bbbb-cccc-0123456789ab';
    await draw();
    await draw(png, other);

    await images().clear(ended(events(), null));
    await images().clear(ended(''));

    await expect(readdir(pictures())).resolves.toEqual([other]);
  });
});
