import { dirname, extname, join, resolve } from 'node:path';

import { isExecutable } from '../sandbox';

const packages: Partial<Record<NodeJS.Architecture, { name: string; target: string }>> = {
  arm64: { name: 'codex-darwin-arm64', target: 'aarch64-apple-darwin' },
  x64: { name: 'codex-darwin-x64', target: 'x86_64-apple-darwin' },
};

// The codex of npm is a Node script, and the sandbox lets no Node start
export function nativeCodex(file: string, architecture: NodeJS.Architecture = process.arch): string | null {
  if (extname(file) !== '.js') {
    return file;
  }
  const native = packages[architecture];
  if (!native) {
    return null;
  }
  const root = resolve(dirname(file), '..');
  const program = join('vendor', native.target, 'bin', 'codex');
  return (
    [
      join(root, 'node_modules', '@openai', native.name, program),
      join(root, '..', native.name, program),
      join(root, program),
    ].find(isExecutable) ?? null
  );
}
