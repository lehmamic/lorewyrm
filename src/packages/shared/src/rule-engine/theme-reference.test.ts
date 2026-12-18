import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const packages = join(import.meta.dirname, '../../..');
const tokens = join(packages, 'design-system/src/tokens');
const primitives = declarations(readFileSync(join(tokens, 'primitives.css'), 'utf8'));
const colors = readFileSync(join(tokens, 'colors.css'), 'utf8');
const reference = JSON.parse(readFileSync(join(packages, 'system-api/theme/theme-reference.json'), 'utf8')) as {
  neutral: Record<'dark' | 'light', Record<string, string>>;
};

function declarations(css: string): Map<string, string> {
  return new Map([...css.matchAll(/--([a-z0-9-]+):\s*([^;]+);/g)].map((match) => [match[1]!, match[2]!.trim()]));
}

function blockOf(mode: 'dark' | 'light'): Map<string, string> {
  const start = colors.indexOf(`:root[data-theme='${mode}']`);
  return new Map([
    ...declarations(colors.slice(0, colors.indexOf('}'))),
    ...declarations(colors.slice(start, colors.indexOf('\n}', start))),
  ]);
}

describe('the theme reference of the plugin contract', () => {
  it.each(['dark', 'light'] as const)('holds the neutral %s colors of the design system', (mode) => {
    const block = blockOf(mode);
    const actual = Object.fromEntries(
      Object.keys(reference.neutral[mode]).map((token) => [
        token,
        primitives.get(/^var\(--([a-z0-9-]+)\)$/.exec(block.get(token) ?? '')?.[1] ?? ''),
      ]),
    );

    expect(reference.neutral[mode]).toEqual(actual);
  });
});
