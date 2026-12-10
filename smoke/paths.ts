import { join } from 'node:path';

export const repositoryRoot = join(import.meta.dirname, '..');
export const webIndexPath = join(repositoryRoot, 'src/web/dist/index.html');
export const studioRoot = join(repositoryRoot, 'src/studio');
export const studioMainPath = join(studioRoot, 'out/main/index.js');
export const webPort = Number(process.env.SMOKE_WEB_PORT) || 4319;
