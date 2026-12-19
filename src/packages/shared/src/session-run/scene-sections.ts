export type SceneSections = {
  readAloud: string | null;
  sequence: string | null;
  npcs: string | null;
  clues: string | null;
};

type SectionName = keyof SceneSections;

const titles: Record<string, SectionName | undefined> = {
  clue: 'clues',
  clues: 'clues',
  hinweis: 'clues',
  hinweise: 'clues',
  npc: 'npcs',
  npcs: 'npcs',
  nsc: 'npcs',
  nscs: 'npcs',
};

const fencePattern = /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})(.*)$/;
const headingPattern = /^ {0,3}(#{1,6})[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/;
const quotePattern = /^ {0,3}> ?/;
const listPattern = /^ {0,3}(?:[-*+]|\d{1,9}[.)])(?:[ \t]|$)/;
const rulePattern = /^ {0,3}([-*_])[ \t]*(?:\1[ \t]*){2,}$/;
const definitionPattern = /^ {0,3}\[[^\]]+\]:[ \t]*\S/;

const interruptions = [headingPattern, fencePattern, listPattern, rulePattern];

const isBlank = (line: string) => line.trim() === '';

function sectionOf(title: string): SectionName | null {
  return titles[title.replace(/[*_:]/g, '').trim().toLowerCase()] ?? null;
}

function splitLeadingQuote(lines: readonly string[]): { quote: string[]; rest: readonly string[] } {
  const quote: string[] = [];
  let end = 0;

  for (let index = 0, isInQuote = false; index < lines.length; index += 1) {
    const line = lines[index]!;

    if (quotePattern.test(line)) {
      quote.push(...lines.slice(end, index).filter(isBlank), line.replace(quotePattern, ''));
      isInQuote = true;
      end = index + 1;
    } else if (isBlank(line)) {
      isInQuote = false;
    } else if (isInQuote && !interruptions.some((pattern) => pattern.test(line))) {
      quote.push(line);
      end = index + 1;
    } else {
      break;
    }
  }
  return { quote, rest: lines.slice(end) };
}

export function splitScene(content: string): SceneSections {
  const { quote, rest } = splitLeadingQuote(content.replace(/\r\n?/g, '\n').split('\n'));
  const blocks: Record<SectionName, string[]> = { readAloud: quote, sequence: [], npcs: [], clues: [] };
  const definitions: string[] = [];
  let section: { name: SectionName; level: number } | null = null;
  let fence: string | null = null;

  for (const line of rest) {
    const [, marker, info = ''] = fencePattern.exec(line) ?? [];

    if (fence !== null) {
      if (marker?.startsWith(fence) && isBlank(info)) {
        fence = null;
      }
    } else if (marker) {
      fence = marker;
    } else {
      const [, marks, title] = headingPattern.exec(line) ?? [];

      if (marks && title !== undefined) {
        const name = sectionOf(title);

        if (name && (section === null || marks.length <= section.level)) {
          section = { name, level: marks.length };
          blocks[name].push('');
          continue;
        }
        if (section !== null && marks.length <= section.level) {
          section = null;
        }
      } else if (definitionPattern.test(line)) {
        definitions.push(line);
        continue;
      }
    }
    blocks[section?.name ?? 'sequence'].push(line);
  }

  const textOf = (block: readonly string[]): string | null => {
    const text = block.join('\n').replace(/^(?:[ \t]*\n)+|\s+$/g, '');
    return isBlank(text) ? null : [text, ...(definitions.length > 0 ? ['', ...definitions] : [])].join('\n');
  };

  return {
    readAloud: textOf(blocks.readAloud),
    sequence: textOf(blocks.sequence),
    npcs: textOf(blocks.npcs),
    clues: textOf(blocks.clues),
  };
}
