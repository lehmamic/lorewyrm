import type { Entry } from '@lorewyrm/plugin-api';

export type EntryPack = { name: string; entries: readonly Entry[] };

type Claim = { by: string; replaced: string; pack: string };

export function replacementProblems(packs: readonly EntryPack[]): string[] {
  const claims = packs.flatMap(({ name, entries }) =>
    entries.flatMap((entry) => (entry.replaces ?? []).map((replaced) => ({ by: entry.id, replaced, pack: name }))),
  );
  const idsOfPack = new Map(
    packs.map(({ name, entries }) => [name, new Set<string>(entries.map((entry) => entry.id))]),
  );
  return [
    ...claims
      .filter(({ replaced, pack }) => idsOfPack.get(pack)?.has(replaced))
      .map(({ by, replaced, pack }) => `${pack}: ${by} replaces ${replaced}, which is still an entry of this pack`),
    ...claims
      .filter(({ by, replaced }) => kindOf(by) !== kindOf(replaced))
      .map(({ by, replaced, pack }) => `${pack}: ${by} replaces ${replaced}, which has another type or rule system`),
    ...replacedTwice(claims),
    ...circles(claims),
  ];
}

function kindOf(id: string): string {
  return id.slice(0, id.lastIndexOf(':'));
}

function replacedTwice(claims: readonly Claim[]): string[] {
  return [...Map.groupBy(claims, (claim) => claim.replaced)].flatMap(([replaced, group]) => {
    const entries = new Map(group.map(({ by, pack }) => [by, pack]));
    return entries.size < 2
      ? []
      : [
          `${replaced} is replaced by more than one entry: ${[...entries].map(([by, pack]) => `${by} (${pack})`).join(', ')}`,
        ];
  });
}

function circles(claims: readonly Claim[]): string[] {
  const successors = Map.groupBy(
    claims.filter(({ by, replaced }) => by !== replaced),
    (claim) => claim.replaced,
  );
  const reported = new Set<string>();
  return claims.flatMap(({ by, replaced }) => {
    const path = by === replaced || reported.has(replaced) ? null : pathBetween(by, replaced, successors);
    path?.forEach((id) => reported.add(id));
    return path ? [`the replacements form a circle: ${[replaced, ...path].join(' -> ')}`] : [];
  });
}

function pathBetween(start: string, end: string, successors: Map<string, Claim[]>): string[] | null {
  const visited = new Set([start]);
  const paths = [[start]];
  for (const path of paths) {
    const last = path.at(-1)!;
    if (last === end) {
      return path;
    }
    for (const { by } of successors.get(last) ?? []) {
      if (!visited.has(by)) {
        visited.add(by);
        paths.push([...path, by]);
      }
    }
  }
  return null;
}
