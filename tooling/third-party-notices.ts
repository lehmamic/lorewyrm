import { existsSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';

import type { Plugin } from 'vite';

const allowedLicenses = ['MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'Apache-2.0', 'OFL-1.1'];

const vitePackage = resolve(import.meta.dirname, '../node_modules/vite/package.json');

const mitText = (author: string) => `MIT License

Copyright (c) ${author}

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the
"Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish,
distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to
the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR
ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`;

type PackageJson = { name: string; version: string; license?: unknown; author?: string | { name?: string } };

const compare = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function licenseText(folder: string, { name, version, license, author }: PackageJson): string {
  const texts = readdirSync(folder)
    .filter((file) => /^(licen[sc]e|copying|notice)/i.test(file))
    .sort(compare)
    // Why: vite appends the licenses of everything it bundles into its own program, which is not in the page.
    .map((file) => readFileSync(join(folder, file), 'utf8').split(/^# Licenses of bundled dependencies/m)[0]!)
    .map((text) => text.replaceAll('\r\n', '\n').trim());
  if (texts.length > 0) {
    return texts.join('\n\n');
  }
  const holder = (typeof author === 'string' ? author : author?.name)?.replace(/\s*[<(].*$/, '');
  if (license !== 'MIT' || !holder) {
    throw new Error(
      `${name} ${version} ships no license text, so the package cannot name it. Leave it out of the page.`,
    );
  }
  return mitText(holder);
}

export function thirdPartyNotices(folders: Iterable<string>): string {
  const notices = new Map<string, string>();
  for (const folder of folders) {
    const packageJson = JSON.parse(readFileSync(join(folder, 'package.json'), 'utf8')) as PackageJson;
    const { name, version, license } = packageJson;
    if (typeof license !== 'string' || !allowedLicenses.includes(license)) {
      throw new Error(
        `${name} ${version} has the license ${JSON.stringify(license)}, which may not be bundled into the CLI. Allowed: ${allowedLicenses.join(', ')}. Leave it out of the page.`,
      );
    }
    notices.set(`${name} ${version}`, `## ${name} ${version}\n\n${license}\n\n${licenseText(folder, packageJson)}\n`);
  }
  const parts = [...notices].sort(([a], [b]) => compare(a, b)).map(([, notice]) => notice);
  return `# Third-party notices\n\nThe page of \`lorewyrm plugin preview\`, in the folder \`preview/\`, contains these packages.\n\n${parts.join('\n')}`;
}

function installedFolder(name: string, from: string): string {
  const roots = createRequire(from).resolve.paths(name) ?? [];
  const folder = roots.map((root) => join(root, name)).find((path) => existsSync(join(path, 'package.json')));
  if (!folder) {
    throw new Error(`${name} is not installed, so its license cannot be checked.`);
  }
  return realpathSync(folder);
}

const packageFolder = (file: string) => /^(.*[\\/]node_modules[\\/](?:@[^\\/]+[\\/])?[^\\/?]+)/.exec(file)?.[1];

function folderOfModule(id: string): string | undefined {
  const name = id.replace('\0', '');
  if (name.startsWith('virtual:yak-css:') || name.startsWith('__vite-optional-peer-dep:')) {
    return undefined;
  }
  if (name.startsWith('vite/')) {
    return installedFolder('vite', vitePackage);
  }
  if (name.startsWith('rolldown')) {
    return installedFolder('rolldown', vitePackage);
  }
  if (!/^([a-z]:)?[\\/]/i.test(name)) {
    throw new Error(`The page contains the module ${name} of unknown origin, so its license cannot be checked.`);
  }
  return packageFolder(name);
}

// Why: an imported style sheet is inlined, so what it imports is no module of the bundle.
function importedByStyles(file: string, found: Set<string>): void {
  for (const [, target] of readFileSync(file, 'utf8').matchAll(/@import\s+['"]([^'"]+)['"]/g)) {
    const imported = target!.startsWith('.') ? resolve(dirname(file), target!) : createRequire(file).resolve(target!);
    const folder = packageFolder(imported);
    if (folder) {
      found.add(folder);
    }
    importedByStyles(imported, found);
  }
}

export function collectBundledPackages(found: Set<string>): Plugin {
  let root = '';
  const add = (folder: string | undefined) => folder && found.add(folder);
  return {
    name: 'collect-bundled-packages',
    configResolved(config) {
      root = config.root;
    },
    generateBundle(_, bundle) {
      for (const output of Object.values(bundle)) {
        if (output.type === 'asset') {
          output.originalFileNames.forEach((file) => add(packageFolder(resolve(root, file))));
          continue;
        }
        for (const [id, { renderedLength }] of Object.entries(output.modules)) {
          const isStyle = id.endsWith('.css');
          if (renderedLength > 0 || isStyle) {
            add(folderOfModule(id));
          }
          if (isStyle && /^([a-z]:)?[\\/]/i.test(id)) {
            importedByStyles(id, found);
          }
        }
      }
    },
  };
}
