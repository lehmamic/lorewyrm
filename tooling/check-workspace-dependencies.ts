import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

type PackageJson = {
  name: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};

export type WorkspacePackage = { path: string; packageJson: PackageJson };

const repositoryRoot = join(import.meta.dirname, '..');
const workspaceRoots = ['src/packages', 'src/systems'];
const workspaceFolders = ['src/web', 'src/studio'];
const pluginPackage = /^@lorewyrm\/system-/;

function packageFiles(): string[] {
  const nested = workspaceRoots.flatMap((root) =>
    readdirSync(join(repositoryRoot, root), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => join(repositoryRoot, root, entry.name, 'package.json')),
  );
  return [
    join(repositoryRoot, 'package.json'),
    ...nested,
    ...workspaceFolders.map((folder) => join(repositoryRoot, folder, 'package.json')),
  ];
}

function readWorkspacePackages(): WorkspacePackage[] {
  return packageFiles().map((file) => ({
    path: relative(repositoryRoot, file),
    packageJson: JSON.parse(readFileSync(file, 'utf8')) as PackageJson,
  }));
}

export function workspaceDependencyProblems(packages: WorkspacePackage[] = readWorkspacePackages()): string[] {
  const problems: string[] = [];
  for (const { path, packageJson } of packages) {
    const all = { ...packageJson.dependencies, ...packageJson.devDependencies, ...packageJson.peerDependencies };
    for (const dependency of Object.keys(all).filter((key) => pluginPackage.test(key))) {
      problems.push(`${path} depends on the plugin ${dependency}; hosts load plugins only as bundles.`);
    }
    const isPluginApiOrPlugin = packageJson.name === '@lorewyrm/plugin-api' || pluginPackage.test(packageJson.name);
    if (isPluginApiOrPlugin && Object.keys(packageJson.dependencies ?? {}).length > 0) {
      problems.push(`${path} must have no runtime dependencies.`);
    }
  }
  return problems;
}

if (process.argv[1] === import.meta.filename) {
  const problems = workspaceDependencyProblems();
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log('workspace dependencies ok');
}
