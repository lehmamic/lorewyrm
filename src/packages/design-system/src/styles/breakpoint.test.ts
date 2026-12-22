import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

import { Breakpoint, mainArea, viewport } from './breakpoint';

const sourceRoot = join(import.meta.dirname, '../../../..');
const scanned = [
  'packages/design-system/src',
  'packages/design-system/showcase',
  'packages/shared/src',
  'web/src',
  'studio/src',
];

const sources = scanned.flatMap((directory) =>
  readdirSync(join(sourceRoot, directory), { recursive: true, encoding: 'utf8' })
    .filter((path) => /\.(tsx?|css)$/.test(path) && !/\.test\.tsx?$/.test(path) && !path.includes('__generated__'))
    .map((path) => {
      const file = join(sourceRoot, directory, path);
      return { path: relative(sourceRoot, file), content: readFileSync(file, 'utf8') };
    }),
);

describe('breakpoints', () => {
  it('separates phone, tablet, laptop and large', () => {
    expect(Breakpoint).toEqual({ Tablet: 640, Laptop: 1024, Large: 1440 });
  });

  it('builds every query from a breakpoint', () => {
    const limits = Object.values(Breakpoint).flatMap((width) => [
      `(min-width: ${width}px)`,
      `(max-width: ${width - 0.02}px)`,
    ]);

    for (const query of [...Object.values(viewport), ...Object.values(mainArea)]) {
      expect(limits).toContain(query.replace('main ', ''));
    }
  });

  it('leaves no other screen width in media queries and queries on the main area', () => {
    const literals = sources.flatMap(({ path, content }) =>
      [...content.matchAll(/@(?:media|container main)\b[^{$]*\bwidth\b[^{]*/g)].map((match) => `${path}: ${match[0]}`),
    );

    expect(sources.length).toBeGreaterThan(500);
    expect(literals).toEqual([]);
  });

  it('asks for the width of the screen in script only where the design system does', () => {
    const scripts = sources
      .filter(({ content }) => /matchMedia\([^)]*width/.test(content) || content.includes('innerWidth'))
      .map(({ path }) => path);

    expect(scripts).toEqual([]);
  });
});
