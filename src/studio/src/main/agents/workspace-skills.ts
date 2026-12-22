import { createHash } from 'node:crypto';
import { cp, lstat, mkdir, readdir, readFile, rename, rm } from 'node:fs/promises';
import { join, relative } from 'node:path';

import type { AgentId } from '../../preload/agent-api';
import { objectOf } from './json-fields';
import { ownerOnlyFolder, readJsonFile, writePrivateFile } from './json-file';

const sharedSkills = join('.agents', 'skills');

export const skillFolders: Record<AgentId, string> = {
  claude: join('.claude', 'skills'),
  codex: sharedSkills,
  antigravity: sharedSkills,
};

const recordName = '.lorewyrm-studio.json';
const draftName = '.lorewyrm-studio-draft';
const retiredName = '.lorewyrm-studio-retired';
// Finder and Explorer leave these behind when someone only looks into a folder
const systemFiles = ['.DS_Store', 'Thumbs.db', 'desktop.ini'];
const skillName = /^[a-z0-9][\w.-]*$/i;

type SkillRecord = Map<string, string[]>;

const sha256 = (content: string | Buffer) => createHash('sha256').update(content).digest('hex');

async function hashOf(folder: string): Promise<string> {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true });
  const contents = await Promise.all(
    entries
      .filter((entry) => !entry.isDirectory() && !systemFiles.includes(entry.name))
      .map(async (entry) => {
        const file = join(entry.parentPath, entry.name);
        const path = relative(folder, file).replaceAll('\\', '/');
        return `${path}\0${entry.isFile() ? sha256(await readFile(file)) : 'not a file'}`;
      }),
  );
  return sha256(contents.sort().join('\n'));
}

async function kindOf(path: string): Promise<'missing' | 'folder' | 'other'> {
  const entry = await lstat(path).catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') {
      return null;
    }
    throw error;
  });
  if (!entry) {
    return 'missing';
  }
  return entry.isDirectory() ? 'folder' : 'other';
}

async function readRecord(file: string): Promise<SkillRecord> {
  const { skills } = objectOf(await readJsonFile(file));
  return new Map(
    Object.entries(objectOf(skills))
      // The agents can write this file, so a name must never lead out of the folder
      .filter(([name]) => skillName.test(name))
      .map(([name, hashes]) => [
        name,
        Array.isArray(hashes) ? hashes.filter((hash): hash is string => typeof hash === 'string') : [],
      ]),
  );
}

const textOfRecord = (record: SkillRecord) =>
  JSON.stringify({ skills: Object.fromEntries([...record].sort(([one], [other]) => (one < other ? -1 : 1))) }, null, 2);

export class WorkspaceSkills {
  private last: Promise<void> = Promise.resolve();
  private readonly reported = new Set<string>();

  constructor(
    private readonly source: string,
    private readonly workspace: string,
  ) {}

  provide(): Promise<void> {
    this.last = this.last
      .then(() => this.updateAll())
      .catch((error: unknown) => console.error('The skills of the agents could not be updated', error));
    return this.last;
  }

  private async updateAll(): Promise<void> {
    const entries = await readdir(this.source, { withFileTypes: true });
    const shipped = entries.filter((entry) => entry.isDirectory()).map(({ name }) => name);
    for (const folder of new Set(Object.values(skillFolders))) {
      await this.update(join(this.workspace, folder), shipped).catch((error: unknown) =>
        console.error(`The skills in ${folder} could not be updated`, error),
      );
    }
  }

  private async update(target: string, shipped: readonly string[]): Promise<void> {
    await mkdir(target, { recursive: true, mode: ownerOnlyFolder });
    const recordFile = join(target, recordName);
    const draft = join(target, draftName);
    const retired = join(target, retiredName);
    const record = await readRecord(recordFile);
    let written = textOfRecord(record);
    const save = async () => {
      const text = textOfRecord(record);
      if (text !== written) {
        await writePrivateFile(recordFile, text);
        written = text;
      }
    };
    await rm(retired, { recursive: true, force: true });

    for (const name of new Set([...shipped, ...record.keys()])) {
      const path = join(target, name);
      const kind = await kindOf(path);
      const present = kind === 'folder' ? await hashOf(path) : null;
      if (kind !== 'missing' && (present === null || !record.get(name)?.includes(present))) {
        record.delete(name);
        this.reportOwn(path);
        continue;
      }
      if (!shipped.includes(name)) {
        if (present !== null) {
          // Renamed first, because a half deleted folder would look like the person's own
          await rename(path, retired);
          await rm(retired, { recursive: true, force: true });
        }
        record.delete(name);
        continue;
      }
      const shippedSkill = join(this.source, name);
      const expected = await hashOf(shippedSkill);
      if (present !== expected) {
        await rm(draft, { recursive: true, force: true });
        await cp(shippedSkill, draft, { recursive: true });
        // Both are recorded until the new one is in place, so that a crash never leaves a skill that looks like the person's own
        record.set(name, present === null ? [expected] : [present, expected]);
        await save();
        if (present !== null) {
          await rename(path, retired);
        }
        await rename(draft, path);
        await rm(retired, { recursive: true, force: true });
      }
      record.set(name, [expected]);
    }
    await save();
  }

  private reportOwn(path: string): void {
    if (!this.reported.has(path)) {
      this.reported.add(path);
      console.warn(`${path} is not from the Studio and stays as it is`);
    }
  }
}
