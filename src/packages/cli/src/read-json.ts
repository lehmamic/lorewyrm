import { existsSync, readFileSync } from 'node:fs';
import { relative } from 'node:path';

export function displayPath(path: string): string {
  return relative(process.cwd(), path) || '.';
}

export function readJson<T>(path: string): T {
  if (!existsSync(path)) {
    throw new Error(`${displayPath(path)} does not exist.`);
  }
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as T;
  } catch (error) {
    throw new Error(`${displayPath(path)} is no valid JSON (${(error as Error).message}).`, { cause: error });
  }
}
