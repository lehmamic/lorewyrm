import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

type NpmPackage = { id: string; name: string; directory: string };

type PackageJson = { name: string; version: string; dependencies?: Record<string, string> };

export type CommandResult = { status: number; stdout: string; stderr: string };

export type RunCommand = (command: string, args: string[], options?: { showOutput?: boolean }) => CommandResult;

export type Workspace = {
  run: RunCommand;
  readVersion: (npmPackage: NpmPackage) => string;
  readDependencies: (npmPackage: NpmPackage) => Record<string, string>;
  writeBuiltVersion: (npmPackage: NpmPackage, version: string) => void;
  log: (message: string) => void;
};

const repositoryRoot = resolve(import.meta.dirname, '..');

export const npmPackages: NpmPackage[] = [
  { id: 'plugin-api', name: '@lorewyrm/plugin-api', directory: 'src/packages/plugin-api' },
  { id: 'cli', name: '@lorewyrm/cli', directory: 'src/packages/cli' },
];

const builtDirectory = ({ directory }: NpmPackage) => join(repositoryRoot, directory, 'dist');

export const tagName = ({ id }: NpmPackage, version: string) => `${id}@${version}`;

function output({ run }: Workspace, command: string, args: string[]): string {
  const { status, stdout, stderr } = run(command, args);
  if (status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed:\n${stderr || stdout}`);
  }
  return stdout.trim();
}

function show({ run }: Workspace, command: string, args: string[]): void {
  if (run(command, args, { showOutput: true }).status !== 0) {
    throw new Error(`${command} ${args.join(' ')} failed.`);
  }
}

function errorCode(stdout: string): string | undefined {
  try {
    return (JSON.parse(stdout) as { error?: { code?: string } }).error?.code;
  } catch {
    return undefined;
  }
}

function lookUpVersions({ run }: Workspace, name: string, field: 'version' | 'versions'): string[] {
  const { status, stdout, stderr } = run('npm', ['view', name, field, '--json']);
  if (status === 0) {
    return stdout.trim() === '' ? [] : [JSON.parse(stdout) as string | string[]].flat();
  }
  if (errorCode(stdout) === 'E404') {
    return [];
  }
  throw new Error(`npm could not look up ${name}:\n${stderr || stdout}`);
}

export function publishedVersions(workspace: Workspace, name: string): string[] {
  return lookUpVersions(workspace, name, 'versions');
}

export function nextVersion(version: string, published: string[]): string {
  const prefix = `${version}-next.`;
  const numbers = published
    .filter((candidate) => candidate.startsWith(prefix))
    .map((candidate) => Number(candidate.slice(prefix.length)))
    .filter(Number.isInteger);
  return `${prefix}${Math.max(-1, ...numbers) + 1}`;
}

function stableVersion(workspace: Workspace, npmPackage: NpmPackage): string {
  const version = workspace.readVersion(npmPackage);
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) {
    throw new Error(`${npmPackage.name}: the version ${version} in package.json must look like 1.2.3.`);
  }
  return version;
}

function buildPackage(workspace: Workspace, npmPackage: NpmPackage): void {
  show(workspace, 'npm', ['run', 'build:package', `--workspace=${npmPackage.name}`]);
}

function pushTag(workspace: Workspace, tag: string): void {
  output(workspace, 'git', ['push', 'origin', `HEAD:refs/tags/${tag}`]);
  workspace.log(`set the tag ${tag}`);
}

function restoreMissingTag(workspace: Workspace, npmPackage: NpmPackage, version: string): void {
  const tag = tagName(npmPackage, version);
  if (output(workspace, 'git', ['ls-remote', '--tags', 'origin', `refs/tags/${tag}`]) !== '') {
    return;
  }
  const publishedCommit = output(workspace, 'npm', ['view', `${npmPackage.name}@${version}`, 'gitHead']);
  if (publishedCommit !== '' && publishedCommit === output(workspace, 'git', ['rev-parse', 'HEAD'])) {
    pushTag(workspace, tag);
  } else {
    workspace.log(
      `::warning::The tag ${tag} is missing. npm names the commit ${publishedCommit || 'unknown'} for this version.`,
    );
  }
}

export function checkPackage(workspace: Workspace, npmPackage: NpmPackage): void {
  const { name } = npmPackage;
  const version = stableVersion(workspace, npmPackage);
  const directory = builtDirectory(npmPackage);
  buildPackage(workspace, npmPackage);
  if (!publishedVersions(workspace, name).includes(version)) {
    show(workspace, 'npm', ['publish', directory, '--dry-run', '--access', 'public']);
    workspace.log(`${name}@${version} is not on npm yet, it is published after the next deploy`);
    return;
  }
  const difference = output(workspace, 'npm', ['diff', `--diff=${name}@${version}`, `--diff=file:${directory}`]);
  if (difference !== '') {
    throw new Error(
      `${name}@${version} is on npm with other content. Raise the version in ${npmPackage.directory}/package.json.\n${difference}`,
    );
  }
  workspace.log(`${name}@${version} is on npm with the same content`);
}

export function publishPackage(workspace: Workspace, npmPackage: NpmPackage): void {
  const { name } = npmPackage;
  const version = stableVersion(workspace, npmPackage);
  if (publishedVersions(workspace, name).includes(version)) {
    workspace.log(`${name}@${version} is already on npm`);
    restoreMissingTag(workspace, npmPackage, version);
    return;
  }
  buildPackage(workspace, npmPackage);
  show(workspace, 'npm', ['publish', builtDirectory(npmPackage), '--access', 'public']);
  workspace.log(`published ${name}@${version}`);
  pushTag(workspace, tagName(npmPackage, version));
}

function requireReleasedDependencies(workspace: Workspace, npmPackage: NpmPackage): void {
  const dependencies = workspace.readDependencies(npmPackage);
  for (const { name } of npmPackages) {
    const range = dependencies[name];
    if (range !== undefined && lookUpVersions(workspace, `${name}@${range}`, 'version').length === 0) {
      throw new Error(
        `${npmPackage.name} needs ${name}@${range}, and npm has no released version that fits. Publish ${name} first.`,
      );
    }
  }
}

export function publishNextPackage(workspace: Workspace, npmPackage: NpmPackage): void {
  const { name } = npmPackage;
  const version = stableVersion(workspace, npmPackage);
  const published = publishedVersions(workspace, name);
  if (published.includes(version)) {
    throw new Error(
      `${name}@${version} is already on npm. Raise the version first, a preview comes before its release.`,
    );
  }
  requireReleasedDependencies(workspace, npmPackage);
  const next = nextVersion(version, published);
  buildPackage(workspace, npmPackage);
  workspace.writeBuiltVersion(npmPackage, next);
  show(workspace, 'npm', ['publish', builtDirectory(npmPackage), '--access', 'public', '--tag', 'next']);
  workspace.log(`published ${name}@${next} with the npm tag next`);
}

function packageOf(id: string | undefined): NpmPackage {
  const npmPackage = npmPackages.find((candidate) => candidate.id === id);
  if (!npmPackage) {
    throw new Error(`Unknown package ${id ?? ''}. Known: ${npmPackages.map((candidate) => candidate.id).join(', ')}.`);
  }
  return npmPackage;
}

const readPackageJson = ({ directory }: NpmPackage) =>
  JSON.parse(readFileSync(join(repositoryRoot, directory, 'package.json'), 'utf8')) as PackageJson;

const localWorkspace: Workspace = {
  run: (command, args, { showOutput = false } = {}) => {
    const { status, stdout, stderr, error } = spawnSync(command, args, {
      cwd: repositoryRoot,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: showOutput ? 'inherit' : 'pipe',
    });
    if (error) {
      throw error;
    }
    return { status: status ?? 1, stdout: stdout ?? '', stderr: stderr ?? '' };
  },
  readVersion: (npmPackage) => readPackageJson(npmPackage).version,
  readDependencies: (npmPackage) => readPackageJson(npmPackage).dependencies ?? {},
  writeBuiltVersion: (npmPackage, version) => {
    const file = join(builtDirectory(npmPackage), 'package.json');
    const packageJson = JSON.parse(readFileSync(file, 'utf8')) as PackageJson;
    writeFileSync(file, `${JSON.stringify({ ...packageJson, version }, null, 2)}\n`);
  },
  log: (message) => console.log(message),
};

if (process.argv[1] === import.meta.filename) {
  const [command, id] = process.argv.slice(2);
  try {
    if (command === 'check') {
      npmPackages.forEach((npmPackage) => checkPackage(localWorkspace, npmPackage));
    } else if (command === 'publish') {
      npmPackages.forEach((npmPackage) => publishPackage(localWorkspace, npmPackage));
    } else if (command === 'publish-next') {
      publishNextPackage(localWorkspace, packageOf(id));
    } else {
      throw new Error('Usage: node tooling/npm-packages.ts check | publish | publish-next <package>');
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
