import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

type PackageJson = {
  name: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
};

const repositoryRoot = join(import.meta.dirname, '..');
const workspaceRoots = ['src/packages', 'src/systems'];
const workspaceFolders = ['src/web', 'src/studio'];
const pluginPackage = /^@dm-tool\/system-(?!api$)/;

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

export function workspaceDependencyProblems(): string[] {
  const problems: string[] = [];
  for (const file of packageFiles()) {
    const packageJson = JSON.parse(readFileSync(file, 'utf8')) as PackageJson;
    const name = relative(repositoryRoot, file);
    const all = { ...packageJson.dependencies, ...packageJson.devDependencies, ...packageJson.peerDependencies };
    for (const dependency of Object.keys(all).filter((key) => pluginPackage.test(key))) {
      problems.push(`${name} depends on the plugin ${dependency}; hosts load plugins only as bundles.`);
    }
    const isPluginApiOrPlugin = packageJson.name === '@dm-tool/system-api' || pluginPackage.test(packageJson.name);
    if (isPluginApiOrPlugin && Object.keys(packageJson.dependencies ?? {}).length > 0) {
      problems.push(`${name} must have no runtime dependencies.`);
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
