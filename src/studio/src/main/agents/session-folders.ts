import { chmod, mkdir, readdir, realpath, rm, stat } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

import { ownerOnlyFolder } from './json-file';

export type SessionFolder = {
  root: string;
  workspace: string;
  home: string;
  state: string;
  temporary: string;
  privatePaths: string[];
  readOnlyPaths: string[];
};

const privateEntries = ['agent', 'home', 'state', 'settings.json', 'mcp.json', 'instructions.md'];
const privateNeighbours = ['codex', 'antigravity', 'settings.json', 'sessions.json'];

// Next to the folder of the agents and not in it, because Claude Code may read nothing in there
export const skillPluginFolder = (agentsFolder: string) => join(dirname(agentsFolder), 'agent-plugin');

const isFolder = (path: string) =>
  stat(path).then(
    (entry) => entry.isDirectory(),
    () => false,
  );

const sessionId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const isSessionId = (value: unknown): value is string => typeof value === 'string' && sessionId.test(value);

export class SessionFolders {
  constructor(
    private readonly root: string,
    private readonly sharedWorkspace: string,
  ) {}

  async open(id: string): Promise<SessionFolder> {
    const root = await this.create(id);
    const ownWorkspace = join(root, 'workspace');
    // Sessions from before the shared workspace keep their drafts and find their conversation by this folder
    if (await isFolder(ownWorkspace)) {
      return this.prepare(root, ownWorkspace);
    }
    await mkdir(this.sharedWorkspace, { recursive: true, mode: ownerOnlyFolder });
    return this.prepare(root, await realpath(this.sharedWorkspace));
  }

  async openPrivate(id: string): Promise<SessionFolder> {
    const root = await this.create(id);
    return this.prepare(root, join(root, 'workspace'));
  }

  async remove(id: string): Promise<void> {
    await rm(this.pathOf(id), { recursive: true, force: true, maxRetries: 3 });
  }

  async keepOnly(ids: readonly string[]): Promise<void> {
    const present = await readdir(this.root).catch(() => []);
    await Promise.all(present.filter((id) => isSessionId(id) && !ids.includes(id)).map((id) => this.remove(id)));
  }

  private async create(id: string): Promise<string> {
    const root = this.pathOf(id);
    await mkdir(root, { recursive: true, mode: ownerOnlyFolder });
    await chmod(this.root, ownerOnlyFolder);
    return realpath(root);
  }

  private async prepare(root: string, workspace: string): Promise<SessionFolder> {
    const sessionsFolder = dirname(root);
    const agentsFolder = dirname(sessionsFolder);
    const isOwnWorkspace = dirname(workspace) === root;
    const otherSessions = isOwnWorkspace
      ? (await readdir(sessionsFolder)).filter((name) => isSessionId(name) && name !== basename(root))
      : [];
    const folder = {
      root,
      workspace,
      home: join(root, 'home'),
      state: join(root, 'state'),
      temporary: join(root, 'tmp'),
      privatePaths: isOwnWorkspace
        ? [
            ...privateEntries.map((name) => join(root, name)),
            ...privateNeighbours.map((name) => join(agentsFolder, name)),
            ...otherSessions.map((name) => join(sessionsFolder, name)),
          ]
        : [agentsFolder],
      readOnlyPaths: [skillPluginFolder(agentsFolder)],
    };
    for (const path of [folder.workspace, folder.home, folder.state, folder.temporary]) {
      await mkdir(path, { recursive: true, mode: ownerOnlyFolder });
    }
    return folder;
  }

  private pathOf(id: string): string {
    if (!isSessionId(id)) {
      throw new Error('Invalid session id.');
    }
    return join(this.root, id);
  }
}
