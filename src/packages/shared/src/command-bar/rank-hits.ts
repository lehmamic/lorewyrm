import { fuzzyMatch, includesFolded } from './fuzzy-match';

export const maxHitsPerGroup = 5;

export type RankCandidate<TGroup extends string> = {
  key: string;
  title: string;
  description?: string;
  keywords?: readonly string[];
  group: TGroup;
  isMatchedBySource?: boolean;
};

export type RankedHit<TCandidate> = TCandidate & { positions: number[] };

export type RankedGroup<TGroup extends string, TCandidate> = {
  group: TGroup;
  hits: RankedHit<TCandidate>[];
  total: number;
};

const minDescriptionQuery = 3;

export function matchCandidate(text: string, candidate: RankCandidate<string>) {
  const match = fuzzyMatch(text, candidate.title);
  if (match) {
    return match;
  }

  const isInTexts =
    text.length >= minDescriptionQuery &&
    [candidate.description, ...(candidate.keywords ?? [])].some((value) => value && includesFolded(text, value));

  return isInTexts || candidate.isMatchedBySource ? { score: 0, positions: [] } : null;
}

function recentBonus(key: string, recentKeys: readonly string[]): number {
  const index = recentKeys.indexOf(key);

  return index < 0 ? 0 : 12 - index * 0.4;
}

export function rankHits<TGroup extends string, TCandidate extends RankCandidate<TGroup>>(
  candidates: readonly TCandidate[],
  text: string,
  recentKeys: readonly string[],
  notLoaded: ReadonlyMap<TGroup, number> = new Map(),
): RankedGroup<TGroup, TCandidate>[] {
  const scored = candidates
    .flatMap((candidate) => {
      const match = matchCandidate(text, candidate);
      const bonus = text ? recentBonus(candidate.key, recentKeys) : 0;

      return match ? [{ hit: { ...candidate, positions: match.positions }, score: match.score + bonus }] : [];
    })
    .sort((a, b) => b.score - a.score);
  const groups = new Map<TGroup, RankedHit<TCandidate>[]>();

  for (const { hit } of scored) {
    const hits = groups.get(hit.group) ?? [];
    groups.set(hit.group, [...hits, hit]);
  }

  return [...groups].map(([group, hits]) => ({
    group,
    hits: hits.slice(0, maxHitsPerGroup),
    total: hits.length + (notLoaded.get(group) ?? 0),
  }));
}
