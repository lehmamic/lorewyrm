import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const packageRoot = join(import.meta.dirname, '..');

function textOf(folder: string, isWanted: (file: string) => boolean): string {
  return readdirSync(join(packageRoot, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx$/.test(file) && isWanted(file))
    .map((file) => readFileSync(join(packageRoot, folder, file), 'utf8'))
    .join('\n');
}

const componentFiles = readdirSync(join(packageRoot, 'src/components'), { recursive: true, encoding: 'utf8' }).filter(
  (file) => file.endsWith('.tsx') && !/\.(styled|test)\.tsx$/.test(file),
);
const index = readFileSync(join(packageRoot, 'src/index.ts'), 'utf8');

const mainComponents = componentFiles
  .map((file) => readFileSync(join(packageRoot, 'src/components', file), 'utf8'))
  .map((source) => /^export (?:function|const) ([A-Z]\w+)/m.exec(source)?.[1])
  .filter((name) => name !== undefined)
  .filter((name) => new RegExp(`\\b${name}\\b`).test(index));

const missingIn = (text: string) => mainComponents.filter((name) => !new RegExp(`<${name}\\b`).test(text)).sort();

// Why: older than the rule. Take a name out when you add what is missing, never add one.
const withoutTest = ['MarkdownLink', 'SelectRoot', 'Spinner'];
const withoutShowcase = [
  'AppShell',
  'Command',
  'Label',
  'MarkdownEditor',
  'MarkdownLink',
  'SelectRoot',
  'TooltipProvider',
  'VisuallyHidden',
];

describe('design system components', () => {
  it('are found', () => {
    expect(mainComponents.length).toBeGreaterThan(50);
  });

  it('are rendered in a test', () => {
    expect(missingIn(textOf('src', (file) => file.endsWith('.test.tsx')))).toEqual(withoutTest);
  });

  it('are shown in the showcase', () => {
    expect(missingIn(textOf('showcase', () => true))).toEqual(withoutShowcase);
  });
});
