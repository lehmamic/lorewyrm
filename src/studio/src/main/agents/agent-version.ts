const versionPattern = /(\d+)\.(\d+)\.(\d+)/;

const partsOf = (version: string): number[] | null => versionPattern.exec(version)?.slice(1).map(Number) ?? null;

export const versionIn = (text: string): string | undefined => /\d+\.\d+\.\d+\S*/.exec(text)?.[0];

export function isOlderThan(version: string | undefined, minimum: string): boolean {
  const actual = partsOf(version ?? '');
  const needed = partsOf(minimum);
  if (!actual || !needed) {
    return false;
  }
  const index = actual.findIndex((part, position) => part !== needed[position]);
  return index >= 0 && actual[index]! < needed[index]!;
}
