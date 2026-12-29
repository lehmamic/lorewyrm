import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'vitest';

import { Tone } from '../components/core/tone';
import { coverColors } from '../components/data-display/cover-color';
import { toneSoft, toneText } from '../styles/tone';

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

type Rgb = [number, number, number];

const primitiveCss = readFileSync(join(tokensDirectory, 'primitives.css'), 'utf8');
const colorCss = readFileSync(join(tokensDirectory, 'colors.css'), 'utf8');

function resolveColor(block: string, token: string): Rgb {
  const primitive = new RegExp(`${token}: var\\((--[a-z0-9-]+)\\)`).exec(block)?.[1];
  return primitiveColor(primitive);
}

function primitiveColor(primitive: string | undefined): Rgb {
  const hex = new RegExp(`${primitive}: #([0-9a-f]{6})`).exec(primitiveCss)?.[1] ?? '';
  return [0, 2, 4].map((start) => Number.parseInt(hex.slice(start, start + 2), 16)) as Rgb;
}

function mix(top: Rgb, bottom: Rgb, share: number): Rgb {
  return top.map((channel, index) => channel * share + bottom[index] * (1 - share)) as Rgb;
}

function luminance(color: Rgb): number {
  const [red, green, blue] = color.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrast(first: Rgb, second: Rgb): number {
  const [darker, lighter] = [luminance(first), luminance(second)].sort((left, right) => left - right);
  return (lighter + 0.05) / (darker + 0.05);
}

describe('design tokens', () => {
  it.each(['dark', 'light'])('keeps muted text readable on every surface in %s mode', (theme) => {
    const block = blockFor(colorCss, `:root[data-theme='${theme}']`);
    const text = resolveColor(block, '--muted');
    const unreadable = ['--bg', '--surface', '--surface-2'].filter(
      (surface) => !(contrast(text, resolveColor(block, surface)) >= 4.5),
    );

    expect(unreadable).toEqual([]);
  });

  it.each(['dark', 'light'])('keeps every rarity readable as text and on its badge in %s mode', (theme) => {
    const block = blockFor(colorCss, `:root[data-theme='${theme}']`);
    const unreadable = [1, 2, 3, 4, 5, 6].flatMap((level) =>
      ['--bg', '--surface', '--surface-2', '--surface-overlay', '--hover']
        .filter((surface) => {
          const text = resolveColor(block, `--rarity-${level}`);
          const background = resolveColor(block, surface);
          return !(contrast(text, background) >= 4.5 && contrast(text, mix(text, background, 0.14)) >= 4.5);
        })
        .map((surface) => `--rarity-${level} on ${surface}`),
    );

    expect(unreadable).toEqual([]);
  });

  it.each(['dark', 'light'])('keeps every tone readable on its soft badge in %s mode', (theme) => {
    const block = blockFor(colorCss, `:root[data-theme='${theme}']`);
    const colorOf = (token: string) => resolveColor(new RegExp(`${token}: var`).test(block) ? block : colorCss, token);
    const tones = Object.values(Tone).filter((tone) => tone !== Tone.Neutral);
    const unreadable = tones.flatMap((tone) => {
      const [, token, share, other] =
        /^color-mix\(in srgb, var\((--[a-z0-9-]+)\) (\d+)%, var\((--[a-z0-9-]+)\)\)$/.exec(toneText(tone)) ?? [];
      const softShare = Number(/ (\d+)%/.exec(toneSoft(tone))?.[1]) / 100;
      const text = mix(colorOf(token), colorOf(other), Number(share) / 100);
      return ['--bg', '--surface', '--surface-2', '--surface-overlay', '--hover']
        .filter((surface) => !(contrast(text, mix(colorOf(token), colorOf(surface), softShare)) >= 4.5))
        .map((surface) => `${tone} on ${surface}`);
    });

    expect(tones).toHaveLength(14);
    expect(unreadable).toEqual([]);
  });

  it.each(['dark', 'light'])('keeps text and links readable on a chosen or hovered option in %s mode', (theme) => {
    const block = blockFor(colorCss, `:root[data-theme='${theme}']`);
    const [red, green, blue, share] = (/--accent-soft: rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/.exec(block) ?? [])
      .slice(1)
      .map(Number);
    const chosen = mix([red, green, blue], resolveColor(block, '--surface'), share);

    for (const text of ['--text-2', '--accent-text']) {
      expect(contrast(resolveColor(block, text), chosen)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(resolveColor(block, text), resolveColor(block, '--hover'))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(['dark', 'light'])('keeps the title on every book cover without a picture readable in %s mode', (theme) => {
    const block = blockFor(colorCss, `:root[data-theme='${theme}']`);
    const [red, green, blue, share] = (/--cover-shade: rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)/.exec(block) ?? [])
      .slice(1)
      .map(Number);
    const title = resolveColor(colorCss, '--on-accent');
    const stops = coverColors.flatMap((color) => {
      const gradient = new RegExp(`--cover-${color}: (.*);`).exec(block)?.[1] ?? '';
      return [...gradient.matchAll(/var\((--[a-z0-9-]+)\)/g)].map(([, primitive]) => ({ color, primitive }));
    });
    const unreadable = stops.filter(({ primitive }) => {
      const background = mix([red, green, blue], primitiveColor(primitive), share);
      return !(contrast(title, background) >= 4.5);
    });

    expect(stops).toHaveLength(coverColors.length * 2);
    expect(unreadable).toEqual([]);
  });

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
