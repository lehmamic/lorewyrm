import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { unzipSync } from 'fflate';

import { displayPath } from '../read-json.ts';

const maxUnpackedBytes = 256 * 1024 * 1024;
const packFile = String.raw`(pack\.json|images/[\w][\w. -]*)`;
const packageFile = new RegExp(
  String.raw`^(manifest\.json|system\.js|golden\.json|${packFile}|compendium/[a-z0-9-]+/${packFile})$`,
);

export function extractArchive(archive: string, target: string): void {
  let unpackedBytes = 0;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(new Uint8Array(readFileSync(archive)), {
      filter: ({ name, originalSize }) => {
        if (!packageFile.test(name)) {
          return false;
        }
        unpackedBytes += originalSize;
        if (unpackedBytes > maxUnpackedBytes) {
          throw new Error('it has more than 256 MB unpacked');
        }
        return true;
      },
    });
  } catch (error) {
    throw new Error(`${displayPath(archive)} is no readable zip (${(error as Error).message}).`, { cause: error });
  }

  for (const [name, content] of Object.entries(files)) {
    const file = join(target, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
  }
}
