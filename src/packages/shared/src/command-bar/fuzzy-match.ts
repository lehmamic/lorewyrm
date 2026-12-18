export type FuzzyMatch = {
  score: number;
  positions: number[];
};

type FoldedText = { text: string; positions: number[] };

const wordBreak = /[\s\-:'’«“"(./,]/;

function fold(source: string): FoldedText {
  let text = '';
  const positions: number[] = [];

  for (let index = 0; index < source.length; index += 1) {
    const folded = source[index].normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
    text += folded;
    positions.push(...Array.from({ length: folded.length }, () => index));
  }

  return { text, positions };
}

function scoreOf(text: string, hits: readonly number[]): number {
  return hits.reduce(
    (score, hit, index) => {
      const startsWord = hit === 0 || wordBreak.test(text[hit - 1]);
      const isConsecutive = index > 0 && hits[index - 1] === hit - 1;
      return score + 1 + (startsWord ? 8 : 0) + (isConsecutive ? 5 : 0);
    },
    -hits[0] * 0.15 - text.length * 0.01,
  );
}

function findInOrder(text: string, letters: string): number[] | null {
  const hits: number[] = [];

  for (const letter of letters) {
    const hit = text.indexOf(letter, (hits.at(-1) ?? -1) + 1);
    if (hit < 0) {
      return null;
    }
    hits.push(hit);
  }

  return hits;
}

function findConnected(text: string, query: string): number[][] {
  const found: number[][] = [];

  for (let start = text.indexOf(query); start >= 0; start = text.indexOf(query, start + 1)) {
    found.push(Array.from({ length: query.length }, (_, offset) => start + offset));
  }

  return found;
}

export function fuzzyMatch(query: string, source: string): FuzzyMatch | null {
  const needle = fold(query.trim()).text;
  if (!needle) {
    return { score: 0, positions: [] };
  }

  const { text, positions } = fold(source);
  const inOrder = findInOrder(text, needle.replace(/\s+/g, ''));
  if (!inOrder) {
    return null;
  }

  const [best] = [...findConnected(text, needle), inOrder]
    .map((hits) => ({ hits, score: scoreOf(text, hits) }))
    .sort((a, b) => b.score - a.score);

  return {
    score: best.score + (text.startsWith(needle) ? 20 : 0),
    positions: [...new Set(best.hits.map((hit) => positions[hit]))],
  };
}

export function includesFolded(query: string, source: string): boolean {
  return fold(source).text.includes(fold(query.trim()).text);
}
