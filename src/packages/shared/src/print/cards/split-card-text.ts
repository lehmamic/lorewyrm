export type CardLimits = { first: number; following: number };

const blockWeight = 30;
const rowWeight = 12;
const tableRow = /^\s*\|/;
const listLine = /^\s*(?:[-*+]|\d+\.)\s/;
const sentenceEnd = /(?<=[.!?:;][)"'“”]*)\s+/;

const weightOf = (block: string) =>
  block.length + blockWeight + (tableRow.test(block) ? block.split('\n').length * rowWeight : 0);

type Piece = { text: string; glue: string };

function wordsOf(text: string, limit: number): Piece[] {
  const pieces: string[] = [];
  for (const word of text.trim().split(/\s+/)) {
    const last = pieces.at(-1);
    if (last !== undefined && last.length + word.length + 1 <= limit) {
      pieces[pieces.length - 1] = `${last} ${word}`;
    } else {
      pieces.push(word);
    }
  }
  return pieces.map((piece) => ({ text: piece, glue: ' ' }));
}

function piecesOf(block: string, limit: number): { head: string; pieces: Piece[] } {
  const lines = block.split('\n');
  if (lines.length > 2 && lines.every((line) => tableRow.test(line))) {
    return {
      head: `${lines.slice(0, 2).join('\n')}\n`,
      pieces: lines.slice(2).map((text) => ({ text, glue: '\n' })),
    };
  }
  if (lines.length > 1 && lines.some((line) => listLine.test(line))) {
    return { head: '', pieces: lines.map((text) => ({ text, glue: '\n' })) };
  }
  return {
    head: '',
    pieces: block
      .trim()
      .split(sentenceEnd)
      .flatMap((sentence) => (sentence.length > limit ? wordsOf(sentence, limit) : [{ text: sentence, glue: ' ' }])),
  };
}

export function splitCardText(text: string, { first, following }: CardLimits): string[] {
  const cards: string[][] = [[]];
  let left = first;

  const startCard = () => {
    cards.push([]);
    left = following;
  };
  const add = (block: string) => {
    cards.at(-1)!.push(block);
    left -= weightOf(block);
  };

  for (const block of text.split(/\n[ \t]*\n/).filter((candidate) => candidate.trim() !== '')) {
    if (weightOf(block) <= left) {
      add(block);
      continue;
    }
    if (weightOf(block) <= following) {
      startCard();
      add(block);
      continue;
    }
    const { head, pieces } = piecesOf(block, Math.max(1, Math.min(first, following) - blockWeight));
    let part = '';
    for (const { text: piece, glue } of pieces) {
      const extended = part === '' ? `${head}${piece}` : `${part}${glue}${piece}`;
      if (weightOf(extended) <= left) {
        part = extended;
        continue;
      }
      if (part !== '') {
        add(part);
      }
      if (cards.at(-1)!.length > 0) {
        startCard();
      }
      part = `${head}${piece}`;
    }
    add(part);
  }

  return cards.map((blocks) => blocks.join('\n\n'));
}
