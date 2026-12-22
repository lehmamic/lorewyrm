import { lstat, readdir, realpath, rm } from 'node:fs/promises';
import { join } from 'node:path';

import { writePrivateFile } from '../json-file';
import { linkFolder } from '../link-folder';
import { skillFolders } from '../workspace-skills';

export type SkillPlugin = { folder: string; readablePaths: string[] };

const pluginName = 'lorewyrm';
const manifestFolder = '.claude-plugin';
const manifestFile = 'plugin.json';

async function keepOnly(folder: string, names: readonly string[]): Promise<void> {
  const entry = await lstat(folder).catch(() => null);
  if (!entry?.isDirectory()) {
    await rm(folder, { force: true });
    return;
  }
  const foreign = (await readdir(folder)).filter((name) => !names.includes(name));
  await Promise.all(foreign.map((name) => rm(join(folder, name), { recursive: true, force: true })));
}

// Claude Code would load the settings of the workspace together with its skills, a plugin brings only the skills
export class ClaudeSkillPlugin {
  private last: Promise<SkillPlugin | null> = Promise.resolve(null);

  constructor(
    private readonly folder: string,
    private readonly workspace: string,
  ) {}

  prepare(): Promise<SkillPlugin | null> {
    this.last = this.last
      .then(() => this.write())
      .catch((error: unknown) => {
        console.error('Claude Code starts without skills', error);
        return null;
      });
    return this.last;
  }

  private async write(): Promise<SkillPlugin> {
    const skills = await realpath(join(this.workspace, skillFolders.claude));
    const link = join(this.folder, 'skills');
    // A command or an agent that a session left here would be loaded by every later one
    await keepOnly(this.folder, [manifestFolder, 'skills']);
    await keepOnly(join(this.folder, manifestFolder), [manifestFile]);
    await linkFolder(link, skills);
    await writePrivateFile(
      join(this.folder, manifestFolder, manifestFile),
      JSON.stringify({ name: pluginName, version: '1.0.0', description: 'Skills of Lorewyrm Studio' }),
    );
    return { folder: this.folder, readablePaths: [link, skills] };
  }
}
