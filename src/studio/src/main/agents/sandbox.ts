import { accessSync, constants, realpathSync, statSync } from 'node:fs';
import { basename, dirname, join, sep } from 'node:path';

import type { Command } from './platform-command';
import { skillFolders } from './workspace-skills';

export type SandboxPlace = {
  name: string;
  path: string;
  kind: 'folder' | 'file';
  isWritable?: boolean;
  isProgram?: boolean;
};

// The agents do not start in a folder they cannot list. The files in it stay closed.
export const listedWorkspace = (path: string): SandboxPlace => ({ name: 'WORKSPACE', path, kind: 'file' });

export const readableSkills = (workspace: string): SandboxPlace => ({
  name: 'SKILLS',
  path: join(workspace, skillFolders.codex),
  kind: 'folder',
});

export type ConfinedProgram = { file: string; folder: string };

const sandboxProgram = '/usr/bin/sandbox-exec';
const homebrewWrappers = '.homebrew-command-wrappers';

const systemFolders = [
  '/System',
  '/usr',
  '/bin',
  '/sbin',
  '/dev',
  '/private/etc',
  '/etc',
  '/private/var/db',
  '/Library/Preferences',
];

const folderParameter = (name: string) => `(subpath (param "${name}"))`;
const placeRule = ({ name, kind }: SandboxPlace) =>
  kind === 'folder' ? folderParameter(name) : `(literal (param "${name}"))`;

function profile(places: readonly SandboxPlace[]): string {
  const writable = places.filter(({ isWritable }) => isWritable).map(placeRule);
  const programs = places.filter(({ isProgram }) => isProgram).map(placeRule);
  return [
    '(version 1)',
    '(allow default)',
    '(deny file-read*)',
    '(allow file-read-metadata)',
    `(allow file-read* (literal "/") ${systemFolders.map((folder) => `(subpath "${folder}")`).join(' ')})`,
    `(allow file-read* ${folderParameter('PROGRAM')} ${places.map(placeRule).join(' ')})`,
    '(deny file-write*)',
    `(allow file-write* ${writable.join(' ')} (literal "/dev/null") (literal "/dev/tty") (regex #"^/dev/ttys[0-9]+$") (literal "/dev/dtracehelper"))`,
    '(deny process-exec)',
    `(allow process-exec (literal "/bin/bash") ${folderParameter('PROGRAM')} ${programs.join(' ')})`,
    '(deny appleevent-send)',
  ].join('\n');
}

export function inSandbox(program: ConfinedProgram, places: readonly SandboxPlace[], args: readonly string[]): Command {
  const parameters = [`PROGRAM=${program.folder}`, ...places.map(({ name, path }) => `${name}=${path}`)];
  return {
    file: sandboxProgram,
    args: ['-p', profile(places), ...parameters.flatMap((parameter) => ['-D', parameter]), program.file, ...args],
  };
}

export function isExecutable(file: string): boolean {
  try {
    accessSync(file, constants.X_OK);
    return statSync(file).isFile();
  } catch {
    return false;
  }
}

const contains = (folder: string, inner: string) => inner === folder || inner.startsWith(folder + sep);

function readableFolder(file: string, home: string): string {
  const folder = dirname(file);
  const isWrapped = basename(folder) === homebrewWrappers;
  const candidate = isWrapped ? dirname(folder) : folder;
  return contains(candidate, home) || (!isWrapped && contains(home, candidate)) ? file : candidate;
}

export function confinedProgram(
  path: string,
  home: string,
  realProgram: (file: string) => string | null = (file) => file,
): ConfinedProgram {
  const file = realProgram(realpathSync(path));
  if (!file || !isExecutable(file)) {
    throw new Error('The program cannot run in the sandbox.');
  }
  return { file, folder: readableFolder(file, realpathSync(home)) };
}
