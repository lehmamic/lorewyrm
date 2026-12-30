import { access, cp, lstat, mkdir, readdir, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { agentIds } from '../../preload/agent-api';
import { temporaryFolder } from './test-dependencies';
import { skillFolders, WorkspaceSkills } from './workspace-skills';

const shippedFolder = join(import.meta.dirname, '../../../skills');
const shippedSkills = join(shippedFolder, '.agents', 'skills');
const mcpFolder = join(import.meta.dirname, '../../../../DmTool.Server/Mcp');
const ownSkills = ['autor', 'charakter', 'chronist', 'dungeon-master', 'lektor', 'uebersetzer'];

const placeOfAgent = { claude: '.claude/skills', codex: '.agents/skills', antigravity: '.agents/skills' };

async function contentsOf(folder: string): Promise<Record<string, string>> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name));
  return Object.fromEntries(
    await Promise.all(
      files.map(async (file) => [file.slice(folder.length + 1), await readFile(file, 'base64')] as const),
    ),
  );
}

let root: string;
let source: string;
let workspace: string;

async function write(file: string, text: string) {
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, text);
}

const placed = (...path: string[]) => join(workspace, '.claude', 'skills', ...path);
const textOf = (...path: string[]) => readFile(placed(...path), 'utf8');

beforeEach(async () => {
  root = await temporaryFolder();
  source = join(root, 'source');
  workspace = join(root, 'workspace');
  await write(join(source, 'plotting', 'SKILL.md'), 'one');
  await write(join(source, 'plotting', 'notes', 'more.md'), 'more');
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => vi.restoreAllMocks());

describe('the skills of the app', () => {
  it.each(agentIds)('are all in the place where %s looks for them', async (agentId) => {
    const names = await readdir(shippedSkills);
    await new WorkspaceSkills(shippedSkills, workspace).provide();

    expect(names).toContain('brainstorming');
    expect(join(skillFolders[agentId])).toBe(join(placeOfAgent[agentId]));
    for (const name of names) {
      const files = await contentsOf(join(workspace, placeOfAgent[agentId], name));
      expect(files).toHaveProperty(['SKILL.md']);
      expect(files).toEqual(await contentsOf(join(shippedSkills, name)));
    }
    expect(console.error).not.toHaveBeenCalled();
  });

  it('are the own ones and those in the lock file, which the notices name', async () => {
    const lock = JSON.parse(await readFile(join(shippedFolder, 'skills-lock.json'), 'utf8')) as { skills: object };
    const notices = await readFile(join(shippedFolder, 'THIRD-PARTY-NOTICES.md'), 'utf8');
    const locked = Object.keys(lock.skills);

    expect((await readdir(shippedSkills)).sort()).toEqual([...locked, ...ownSkills].sort());
    expect(locked.filter((name) => !notices.includes(`\`${name}\``))).toEqual([]);
  });

  it('all have requests that should call them, and some requests need none', async () => {
    const file = await readFile(join(shippedFolder, 'evals', 'triggers.json'), 'utf8');
    const triggers = JSON.parse(file) as { query: string; skill: string | null }[];
    const wanted = new Set(triggers.map(({ skill }) => skill));

    expect([...wanted].filter((name) => name !== null).sort()).toEqual((await readdir(shippedSkills)).sort());
    expect(wanted).toContain(null);
  });
});

describe.each(ownSkills)('the own skill %s', (name) => {
  const skillText = () => readFile(join(shippedSkills, name, 'SKILL.md'), 'utf8');

  it('is one file with a name and a description that agents accept', async () => {
    const [, frontmatter = ''] = (await skillText()).split(/^---$/m);
    const description = JSON.parse(/^description: (.+)$/m.exec(frontmatter)?.[1] ?? '""') as string;

    await expect(readdir(join(shippedSkills, name))).resolves.toEqual(['SKILL.md']);
    expect(frontmatter).toContain(`\nname: ${name}\n`);
    expect(description).not.toBe('');
    expect(description.length).toBeLessThanOrEqual(1024);
    expect(ownSkills.filter((other) => other !== name && !description.includes(`${other} `))).toEqual([]);
  });

  it('names only tools that the server has', async () => {
    const files = (await readdir(mcpFolder)).filter((file) => file.endsWith('Tools.cs'));
    const sources = await Promise.all(files.map((file) => readFile(join(mcpFolder, file), 'utf8')));
    const tools = sources.flatMap((source) =>
      [...source.matchAll(/McpServerTool\(Name = "(\w+)"/g)].map(([, tool]) => tool),
    );
    const named = [...(await skillText()).matchAll(/`([a-z]+(?:_[a-z]+)+)`/g)].map(([, tool]) => tool);

    expect(named.length).toBeGreaterThan(0);
    expect(named.filter((tool) => !tools.includes(tool))).toEqual([]);
  });

  it('has two to three evals outside of what is shipped', async () => {
    const file = await readFile(join(shippedFolder, 'evals', name, 'evals.json'), 'utf8');
    const { skill_name, evals } = JSON.parse(file) as { skill_name: string; evals: { expectations: string[] }[] };

    expect(skill_name).toBe(name);
    expect([2, 3]).toContain(evals.length);
    expect(evals.every(({ expectations }) => expectations.length > 0)).toBe(true);
  });
});

describe('WorkspaceSkills', () => {
  it('updates changed skills and removes what is no longer shipped', async () => {
    await write(join(source, 'mapping', 'SKILL.md'), 'map');
    const skills = new WorkspaceSkills(source, workspace);
    await skills.provide();
    await expect(textOf('mapping', 'SKILL.md')).resolves.toBe('map');

    await write(join(source, 'plotting', 'SKILL.md'), 'two');
    await rm(join(source, 'plotting', 'notes'), { recursive: true });
    await rm(join(source, 'mapping'), { recursive: true });
    await new WorkspaceSkills(source, workspace).provide();
    await expect(textOf('plotting', 'SKILL.md')).resolves.toBe('two');
    expect((await readdir(placed())).sort()).toEqual(['.lorewyrm-studio.json', 'plotting']);
    await expect(readdir(placed('plotting'))).resolves.toEqual(['SKILL.md']);
  });

  it('leaves an edited copy to the person, also after an update and when it is no longer shipped', async () => {
    const skills = new WorkspaceSkills(source, workspace);
    await skills.provide();
    await write(placed('plotting', 'SKILL.md'), 'edited');
    await skills.provide();
    await expect(textOf('plotting', 'SKILL.md')).resolves.toBe('edited');

    await write(join(source, 'plotting', 'SKILL.md'), 'two');
    await skills.provide();
    await rm(join(source, 'plotting'), { recursive: true });
    await skills.provide();
    await expect(textOf('plotting', 'SKILL.md')).resolves.toBe('edited');
    await expect(textOf('plotting', 'notes', 'more.md')).resolves.toBe('more');
    expect(console.warn).toHaveBeenCalledOnce();
  });

  it('leaves an edited copy that is no longer shipped at once', async () => {
    const skills = new WorkspaceSkills(source, workspace);
    await skills.provide();
    await write(placed('plotting', 'notes', 'own.md'), 'own');
    await rm(join(source, 'plotting'), { recursive: true });
    await skills.provide();

    await expect(textOf('plotting', 'notes', 'own.md')).resolves.toBe('own');
    await expect(textOf('.lorewyrm-studio.json')).resolves.not.toContain('plotting');
  });

  it('leaves an own skill in the place of a deleted shipped one', async () => {
    const skills = new WorkspaceSkills(source, workspace);
    await skills.provide();
    await rm(placed('plotting'), { recursive: true });
    await write(placed('plotting', 'SKILL.md'), 'my plotting');
    await skills.provide();

    await expect(readdir(placed('plotting'))).resolves.toEqual(['SKILL.md']);
    await expect(textOf('plotting', 'SKILL.md')).resolves.toBe('my plotting');
  });

  it('takes a file replaced by a link for a change of the person', async () => {
    const skills = new WorkspaceSkills(source, workspace);
    await skills.provide();
    await rm(placed('plotting', 'SKILL.md'));
    await symlink(join(source, 'plotting', 'SKILL.md'), placed('plotting', 'SKILL.md'));
    await skills.provide();

    expect((await lstat(placed('plotting', 'SKILL.md'))).isSymbolicLink()).toBe(true);
    expect(console.warn).toHaveBeenCalledOnce();
  });

  it('still updates a copy that Finder left its file in', async () => {
    const skills = new WorkspaceSkills(source, workspace);
    await skills.provide();
    await write(placed('plotting', '.DS_Store'), 'finder');
    await write(join(source, 'plotting', 'SKILL.md'), 'two');
    await skills.provide();

    await expect(textOf('plotting', 'SKILL.md')).resolves.toBe('two');
  });

  it.each(['before', 'during', 'after'])('finishes an update that stopped %s the swap', async (moment) => {
    const hashes = async () =>
      (JSON.parse(await textOf('.lorewyrm-studio.json')) as { skills: Record<string, string[]> }).skills.plotting ?? [];
    const skills = new WorkspaceSkills(source, workspace);
    await skills.provide();
    const old = await hashes();
    await cp(placed('plotting'), join(root, 'old'), { recursive: true });
    await write(join(source, 'plotting', 'SKILL.md'), 'two');
    await skills.provide();
    const current = await hashes();

    await write(placed('.lorewyrm-studio.json'), JSON.stringify({ skills: { plotting: [...old, ...current] } }));
    if (moment !== 'after') {
      await rm(placed('plotting'), { recursive: true });
      await cp(join(root, 'old'), placed(moment === 'before' ? 'plotting' : '.lorewyrm-studio-retired'), {
        recursive: true,
      });
    } else {
      await cp(join(root, 'old'), placed('.lorewyrm-studio-retired'), { recursive: true });
    }
    await skills.provide();

    await expect(textOf('plotting', 'SKILL.md')).resolves.toBe('two');
    expect((await readdir(placed())).sort()).toEqual(['.lorewyrm-studio.json', 'plotting']);
    await expect(hashes()).resolves.toEqual(current);
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('writes nothing when everything is up to date', async () => {
    const skills = new WorkspaceSkills(source, workspace);
    await skills.provide();
    const before = await Promise.all([stat(placed('plotting')), stat(placed('.lorewyrm-studio.json'))]);
    await skills.provide();
    const after = await Promise.all([stat(placed('plotting')), stat(placed('.lorewyrm-studio.json'))]);

    expect(after.map(({ ino }) => ino)).toEqual(before.map(({ ino }) => ino));
  });

  it('never touches skills of the person, not even with the name of a shipped one or as a link', async () => {
    await write(join(source, 'mapping', 'SKILL.md'), 'map');
    await write(join(root, 'linked', 'SKILL.md'), 'linked');
    await write(placed('mine', 'SKILL.md'), 'mine');
    await write(placed('plotting', 'SKILL.md'), 'my plotting');
    await symlink(join(root, 'linked'), placed('mapping'));
    const skills = new WorkspaceSkills(source, workspace);
    await skills.provide();
    await skills.provide();
    await rm(join(source, 'plotting'), { recursive: true });
    await skills.provide();

    await expect(textOf('mine', 'SKILL.md')).resolves.toBe('mine');
    await expect(textOf('plotting', 'SKILL.md')).resolves.toBe('my plotting');
    await expect(textOf('mapping', 'SKILL.md')).resolves.toBe('linked');
    expect(console.warn).toHaveBeenCalledTimes(2);
  });

  it('takes a record that cannot be read for empty and never follows it out of the folder', async () => {
    await write(join(root, 'precious', 'file.txt'), 'keep');
    await write(placed('plotting', 'SKILL.md'), 'my plotting');
    await write(placed('.lorewyrm-studio.json'), '{ broken');
    await new WorkspaceSkills(source, workspace).provide();
    await expect(textOf('plotting', 'SKILL.md')).resolves.toBe('my plotting');

    await write(
      placed('.lorewyrm-studio.json'),
      JSON.stringify({ skills: { '../../../precious': ['x'], '..': [], plotting: 7 } }),
    );
    await new WorkspaceSkills(source, workspace).provide();
    await expect(access(join(root, 'precious', 'file.txt'))).resolves.toBeUndefined();
    await expect(textOf('plotting', 'SKILL.md')).resolves.toBe('my plotting');
  });

  it('works for two sessions at once and goes on after a failure', async () => {
    const missing = new WorkspaceSkills(join(root, 'missing'), workspace);
    await expect(missing.provide()).resolves.toBeUndefined();
    expect(console.error).toHaveBeenCalledOnce();

    await write(join(workspace, '.agents'), 'a file in the way');
    const skills = new WorkspaceSkills(source, workspace);
    await Promise.all([skills.provide(), skills.provide()]);
    await expect(textOf('plotting', 'notes', 'more.md')).resolves.toBe('more');
    expect(console.error).toHaveBeenCalledTimes(3);
  });
});
