import { accessSync, constants, statSync } from 'node:fs';
import { posix, win32 } from 'node:path';

const windowsEndings = ['.exe', '.cmd', '.bat'];

export const pathDelimiter = (platform: NodeJS.Platform): string => (platform === 'win32' ? ';' : ':');

function isProgram(file: string, platform: NodeJS.Platform): boolean {
  try {
    if (!statSync(file).isFile()) {
      return false;
    }
    if (platform !== 'win32') {
      accessSync(file, constants.X_OK);
    }
    return true;
  } catch {
    return false;
  }
}

export function findOnPath(
  name: string,
  searchPath: string,
  platform: NodeJS.Platform,
  exists: (file: string, platform: NodeJS.Platform) => boolean = isProgram,
): string | undefined {
  const { join, isAbsolute } = platform === 'win32' ? win32 : posix;
  const endings = platform === 'win32' ? windowsEndings : [''];
  return searchPath
    .split(pathDelimiter(platform))
    .filter((folder) => isAbsolute(folder))
    .flatMap((folder) => endings.map((ending) => join(folder, `${name}${ending}`)))
    .find((file) => exists(file, platform));
}
