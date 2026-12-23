import { createHash } from 'node:crypto';
import { join } from 'node:path';

export const repositoryRoot = join(import.meta.dirname, '..');
export const webIndexPath = join(repositoryRoot, 'src/web/dist/index.html');
export const studioRoot = join(repositoryRoot, 'src/studio');
export const studioMainPath = join(studioRoot, 'out/main/index.js');
export const fakeAgentsPath = join(repositoryRoot, 'tooling/verify/fake-agents');

const worktreePort = 20_000 + (createHash('sha256').update(repositoryRoot).digest().readUInt32BE() % 10_000);
export const webPort = Number(process.env.SMOKE_WEB_PORT) || worktreePort;
