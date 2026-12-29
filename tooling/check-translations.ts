import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const repositoryRoot = join(import.meta.dirname, '..');

const catalogs = [
  'src/packages/shared/src/locales',
  'src/packages/plugin-preview/src/locales',
  'src/studio/src/renderer/src/locales',
  'src/web/src/locales',
].flatMap((folder) => ['en', 'de'].map((locale) => `${folder}/${locale}.po`));

export function untranslated(catalog: string): string[] {
  return catalog
    .split(/\n\n+/)
    .filter((entry) => !/^#~/m.test(entry) && /^msgstr ""$(?!\n")/m.test(entry))
    .map((entry) => /^msgid "(.*)"$/m.exec(entry)?.[1] ?? '')
    .filter((id) => id !== '');
}

if (process.argv[1] === import.meta.filename) {
  const read = () => catalogs.map((file) => readFileSync(join(repositoryRoot, file), 'utf8'));
  const before = read();
  const { status, stderr } = spawnSync('npm', ['run', 'lingui:extract'], { cwd: repositoryRoot, encoding: 'utf8' });
  if (status !== 0) {
    throw new Error(stderr);
  }
  const after = read();
  const problems = catalogs.flatMap((file, index) => [
    ...(before[index] === after[index] ? [] : [`${file} was stale and is updated now. Translate it and commit it.`]),
    ...(file.endsWith('/de.po') ? untranslated(after[index]!).map((id) => `${file}: "${id}" has no translation.`) : []),
  ]);
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    process.exit(1);
  }
  console.log('translations ok');
}
