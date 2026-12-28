import type { EntryFact } from './entry-fact';

export type SplitDescription = {
  subtitle: string | null;
  facts: EntryFact[];
  body: string;
};

const factPattern = /\*\*([^*\n]{1,40}?):?\*\*[ \t]*([^*\s][^*\n]*)/g;
const emphasisPattern = /(?<!\*)\*([^*\n]+)\*(?!\*)/g;
const maximumSubtitleLength = 160;

function factsOf(block: string): EntryFact[] | null {
  const lines = block.split('\n').map((line) => line.trim());

  if (!lines.every((line) => line.replace(factPattern, '') === '')) {
    return null;
  }

  return lines.flatMap((line) =>
    [...line.matchAll(factPattern)].map((match) => ({ label: match[1]!.trim(), value: match[2]!.trim() })),
  );
}

function isTable(block: string): boolean {
  return block.split('\n').every((line) => line.trim().startsWith('|'));
}

function isSubtitle(block: string): boolean {
  return !block.includes('\n') && block.length <= maximumSubtitleLength && !/^(#|\*\*|[-|>])/.test(block);
}

export function splitDescription(description: string, { dropTables }: { dropTables: boolean }): SplitDescription {
  const blocks = description
    .split(/\n[ \t]*\n/)
    .map((block) => block.trim())
    .filter((block) => block !== '');
  const hasSubtitle = blocks.length > 1 && isSubtitle(blocks[0]!) && factsOf(blocks[1]!) !== null;
  const facts: EntryFact[] = [];
  let index = hasSubtitle ? 1 : 0;

  for (; index < blocks.length; index += 1) {
    const block = blocks[index]!;
    const found = factsOf(block);

    if (found) {
      facts.push(...found);
    } else if (!(dropTables && facts.length > 0 && isTable(block))) {
      break;
    }
  }

  if (facts.length === 0) {
    return { subtitle: null, facts, body: description };
  }

  return {
    subtitle: hasSubtitle ? blocks[0]!.replace(/^\*+|\*+$/g, '') : null,
    facts,
    body: blocks.slice(index).join('\n\n'),
  };
}

export function factsBeforeHeading(body: string): EntryFact[] {
  const head = body.split(/^#/m, 1)[0]!.replace(emphasisPattern, '$1');
  return head.split(/\n[ \t]*\n/).flatMap((block) => factsOf(block.trim()) ?? []);
}
