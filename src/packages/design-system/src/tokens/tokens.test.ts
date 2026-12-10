import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

const packageRoot = join(import.meta.dirname, '../..');
const tokensDirectory = join(packageRoot, 'src/tokens');

function filesIn(directory: string, extensions: string[]): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);

    if (statSync(path).isDirectory()) {
      return filesIn(path, extensions);
    }

    return extensions.some((extension) => path.endsWith(extension)) ? [path] : [];
  });
}

const tokenCss = filesIn(tokensDirectory, ['.css']).map((path) => readFileSync(path, 'utf8'));
const definedTokens = new Set(
  tokenCss.flatMap((css) => [...css.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1])),
);

const sourceFiles = [
  ...filesIn(join(packageRoot, 'src'), ['.ts', '.tsx']),
  ...filesIn(join(packageRoot, 'showcase'), ['.ts', '.tsx']),
].filter((path) => !path.endsWith('.test.ts') && !path.endsWith('.test.tsx') && !path.includes('/src/test/'));

const sources = sourceFiles.map((path) => ({ path: relative(packageRoot, path), content: readFileSync(path, 'utf8') }));

function blockFor(css: string, selector: string): string {
  const start = css.indexOf(selector);
  const open = css.indexOf('{', start);
  const close = css.indexOf('}', open);
  return start === -1 ? '' : css.slice(open + 1, close);
}

function tokensIn(block: string): string[] {
  return [...block.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]).sort();
}

describe('design tokens', () => {
  it('only references tokens that are defined', () => {
    const undefinedReferences = sources.flatMap(({ path, content }) =>
      [...content.matchAll(/var\((--[a-z0-9-]+)/g)]
        .map((match) => match[1])
        .filter((token) => !token.startsWith('--radix-') && !definedTokens.has(token) && !content.includes(`${token}:`))
        .map((token) => `${path}: ${token}`),
    );

    expect(undefinedReferences).toEqual([]);
  });

  it('uses no raw colors outside the token files', () => {
    const rawColors = sources.flatMap(({ path, content }) =>
      [...content.matchAll(/#[0-9a-fA-F]{3,8}\b|\b(?:rgb|rgba|hsl|hsla|oklch)\(/g)].map(
        (match) => `${path}: ${match[0]}`,
      ),
    );

    expect(rawColors).toEqual([]);
  });

  it('uses only semantic tokens outside the token files', () => {
    const primitives = new Set(
      [...readFileSync(join(tokensDirectory, 'primitives.css'), 'utf8').matchAll(/(--[a-z0-9-]+)\s*:/g)].map(
        (match) => match[1],
      ),
    );
    const primitiveReferences = sources.flatMap(({ path, content }) =>
      [...content.matchAll(/var\((--[a-z0-9-]+)/g)]
        .map((match) => match[1])
        .filter((token) => primitives.has(token))
        .map((token) => `${path}: ${token}`),
    );

    expect(primitiveReferences).toEqual([]);
  });

  it('uses no inline styles', () => {
    const inlineStyles = sources.filter(({ content }) => /\bstyle=\{/.test(content)).map(({ path }) => path);

    expect(inlineStyles).toEqual([]);
  });

  it('uses no native selects or date and time inputs', () => {
    const nativeControls = sources.flatMap(({ path, content }) =>
      [...content.matchAll(/<select\b|type=["'](?:date|time|datetime-local|month|week)["']/g)].map(
        (match) => `${path}: ${match[0]}`,
      ),
    );

    expect(nativeControls).toEqual([]);
  });

  it('defines the same color tokens for dark and light mode', () => {
    const colors = readFileSync(join(tokensDirectory, 'colors.css'), 'utf8');
    const dark = tokensIn(blockFor(colors, ":root[data-theme='dark']"));
    const light = tokensIn(blockFor(colors, ":root[data-theme='light']"));

    expect(light).toEqual(dark);
  });

  it('defines the same shadows for dark and light mode', () => {
    const elevation = readFileSync(join(tokensDirectory, 'elevation.css'), 'utf8');
    const dark = tokensIn(blockFor(elevation, ":root[data-theme='dark']"));
    const light = tokensIn(blockFor(elevation, ":root[data-theme='light']"));

    expect(light).toEqual(dark);
  });
});
