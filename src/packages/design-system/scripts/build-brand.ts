import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { Resvg } from '@resvg/resvg-js';

import {
  logoMarkPath,
  logoMarkSmallPath,
  wordmarkLorePath,
  wordmarkWidth,
  wordmarkWyrmPath,
} from '../src/components/core/logo-paths.ts';

const packageRoot = resolve(import.meta.dirname, '..');
const repositoryRoot = resolve(packageRoot, '../../..');
const brandDirectory = join(repositoryRoot, 'docs/brand');
const webPublicDirectory = join(repositoryRoot, 'src/web/public');
const mailDirectory = join(webPublicDirectory, 'mail');
const studioBuildDirectory = join(repositoryRoot, 'src/studio/build');

const primitives = readFileSync(join(packageRoot, 'src/tokens/primitives.css'), 'utf8');

function color(token: string): string {
  const match = primitives.match(new RegExp(`--${token}:\\s*(#[0-9a-fA-F]{6})`));

  if (!match) {
    throw new Error(`Missing primitive token --${token}`);
  }

  return match[1];
}

const colors = {
  textOnDark: color('ink-100'),
  mutedOnDark: color('ink-400'),
  surfaceDark: color('ink-900'),
  borderDark: color('ink-700'),
  textOnLight: color('slate-900'),
  mutedOnLight: color('slate-500'),
  onGradient: color('white'),
  gradient: [color('blue-600'), color('indigo-600'), color('purple-600')],
};

type MarkKind = 'detailed' | 'small';

const marks: Record<MarkKind, { path: string; centerX: number; centerY: number; widthShare: number }> = {
  detailed: { path: logoMarkPath, centerX: 31, centerY: 34.25, widthShare: 6.6 / 512 },
  small: { path: logoMarkSmallPath, centerX: 31.5, centerY: 34.75, widthShare: 7.3 / 512 },
};

const round = (value: number) => Number(value.toFixed(2));

const svg = (viewBox: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}">${body}</svg>\n`;

const markPath = (kind: MarkKind, fill: string) => `<path fill="${fill}" fill-rule="evenodd" d="${marks[kind].path}"/>`;

function placedMark(kind: MarkKind, fill: string, offset: number, size: number): string {
  const mark = marks[kind];
  const scale = Number((mark.widthShare * size).toFixed(3));
  const x = round(offset + size / 2 - mark.centerX * scale);
  const y = round(offset + size / 2 - mark.centerY * scale);

  return `<g transform="translate(${x} ${y}) scale(${scale})">${markPath(kind, fill)}</g>`;
}

type DarkTileOptions = { size?: number; offset?: number; radius?: number; canvas?: number; frame?: boolean };

function darkTile(
  kind: MarkKind,
  { size = 512, offset = 0, radius = 112, canvas = 512, frame = true }: DarkTileOptions = {},
) {
  const borderWidth = round(size / 64);
  const border = frame
    ? `<rect x="${offset + borderWidth / 2}" y="${offset + borderWidth / 2}" width="${size - borderWidth}" height="${size - borderWidth}" rx="${radius - borderWidth / 2}" fill="none" stroke="${colors.borderDark}" stroke-width="${borderWidth}"/>`
    : '';

  return svg(
    `0 0 ${canvas} ${canvas}`,
    `<rect x="${offset}" y="${offset}" width="${size}" height="${size}" rx="${radius}" fill="${colors.surfaceDark}"/>${border}${placedMark(kind, colors.textOnDark, offset, size)}`,
  );
}

function gradientTile(kind: MarkKind) {
  const stops = colors.gradient
    .map((stop, index) => `<stop offset="${index / (colors.gradient.length - 1)}" stop-color="${stop}"/>`)
    .join('');

  return svg(
    '0 0 512 512',
    `<defs><linearGradient id="brand" x1="0" y1="0" x2="1" y2="1">${stops}</linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#brand)"/>${placedMark(kind, '#ffffff', 0, 512)}`,
  );
}

const lockup = (ink: string, muted: string) =>
  svg(
    `0 0 ${80 + wordmarkWidth} 64`,
    `${markPath('detailed', ink)}<g transform="translate(80 43)"><path fill="${ink}" d="${wordmarkLorePath}"/><path fill="${muted}" d="${wordmarkWyrmPath}"/></g>`,
  );

const png = (source: string, size: number) =>
  new Resvg(source, { fitTo: { mode: 'width', value: size } }).render().asPng();

function argb(source: string, size: number): Buffer {
  const pixels = new Resvg(source, { fitTo: { mode: 'width', value: size } }).render().pixels;
  const pixelCount = size * size;
  const channels = [3, 0, 1, 2].map((channel) =>
    Buffer.from(Array.from({ length: pixelCount }, (_, index) => pixels[index * 4 + channel])),
  );
  const runs = channels.flatMap((plane) => {
    const chunks: Buffer[] = [];
    for (let start = 0; start < plane.length; start += 128) {
      const chunk = plane.subarray(start, start + 128);
      chunks.push(Buffer.from([chunk.length - 1]), chunk);
    }
    return chunks;
  });

  return Buffer.concat([Buffer.from('ARGB', 'ascii'), ...runs]);
}

function ico(images: { size: number; data: Buffer }[]): Buffer {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);

  let offset = header.length;
  images.forEach(({ size, data }, index) => {
    const entry = 6 + index * 16;
    header.writeUInt8(size >= 256 ? 0 : size, entry);
    header.writeUInt8(size >= 256 ? 0 : size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });

  return Buffer.concat([header, ...images.map(({ data }) => data)]);
}

function icns(images: { type: string; data: Buffer }[]): Buffer {
  const entries = images.map(({ type, data }) => {
    const entryHeader = Buffer.alloc(8);
    entryHeader.write(type, 0, 'ascii');
    entryHeader.writeUInt32BE(data.length + 8, 4);
    return Buffer.concat([entryHeader, data]);
  });
  const fileHeader = Buffer.alloc(8);
  fileHeader.write('icns', 0, 'ascii');
  fileHeader.writeUInt32BE(8 + entries.reduce((total, entry) => total + entry.length, 0), 4);

  return Buffer.concat([fileHeader, ...entries]);
}

for (const directory of [brandDirectory, webPublicDirectory, mailDirectory, studioBuildDirectory]) {
  mkdirSync(directory, { recursive: true });
}

const favicon = darkTile('small');
const appIcon = darkTile('detailed');
const maskableIcon = svg(
  '0 0 512 512',
  `<rect width="512" height="512" fill="${colors.surfaceDark}"/>${placedMark('detailed', colors.textOnDark, 64, 384)}`,
);
const macIcon = darkTile('detailed', { size: 824, offset: 100, radius: 185, canvas: 1024 });
const macIconSmall = darkTile('small', { size: 824, offset: 100, radius: 185, canvas: 1024 });

const brandFiles: Record<string, string> = {
  'lorewyrm-mark.svg': svg('0 0 64 64', markPath('detailed', 'currentColor')),
  'lorewyrm-mark-small.svg': svg('0 0 64 64', markPath('small', 'currentColor')),
  'lorewyrm-logo-dark.svg': lockup(colors.textOnDark, colors.mutedOnDark),
  'lorewyrm-logo-light.svg': lockup(colors.textOnLight, colors.mutedOnLight),
  'lorewyrm-app-icon.svg': gradientTile('detailed'),
  'lorewyrm-app-icon-dark.svg': appIcon,
  'lorewyrm-favicon.svg': favicon,
};

for (const [name, content] of Object.entries(brandFiles)) {
  writeFileSync(join(brandDirectory, name), content);
}

writeFileSync(join(webPublicDirectory, 'favicon.svg'), favicon);
writeFileSync(
  join(webPublicDirectory, 'favicon.ico'),
  ico([16, 32, 48].map((size) => ({ size, data: png(favicon, size) }))),
);
writeFileSync(
  join(webPublicDirectory, 'apple-touch-icon.png'),
  png(darkTile('detailed', { radius: 0, frame: false }), 180),
);

writeFileSync(join(webPublicDirectory, 'icon-192.png'), png(appIcon, 192));
writeFileSync(join(webPublicDirectory, 'icon-512.png'), png(appIcon, 512));
// A launcher cuts a maskable icon to its own shape, so the mark stays inside the safe zone
writeFileSync(join(webPublicDirectory, 'icon-maskable-512.png'), png(maskableIcon, 512));

// Mail clients show no SVG. Twice the 150 px the mail layout gives it, for sharp screens.
writeFileSync(join(mailDirectory, 'lorewyrm-logo.png'), png(lockup(colors.onGradient, colors.onGradient), 300));

writeFileSync(join(studioBuildDirectory, 'icon.png'), png(macIcon, 1024));
writeFileSync(
  join(studioBuildDirectory, 'icon.ico'),
  ico([
    ...[16, 32, 48].map((size) => ({ size, data: png(favicon, size) })),
    ...[64, 128, 256].map((size) => ({ size, data: png(appIcon, size) })),
  ]),
);
writeFileSync(
  join(studioBuildDirectory, 'icon.icns'),
  icns([
    { type: 'ic04', data: argb(macIconSmall, 16) },
    { type: 'ic05', data: argb(macIconSmall, 32) },
    { type: 'ic11', data: png(macIconSmall, 32) },
    { type: 'ic12', data: png(macIcon, 64) },
    { type: 'ic07', data: png(macIcon, 128) },
    { type: 'ic13', data: png(macIcon, 256) },
    { type: 'ic08', data: png(macIcon, 256) },
    { type: 'ic14', data: png(macIcon, 512) },
    { type: 'ic09', data: png(macIcon, 512) },
    { type: 'ic10', data: png(macIcon, 1024) },
  ]),
);

console.log('Brand assets written to docs/brand, src/web/public and src/studio/build');
