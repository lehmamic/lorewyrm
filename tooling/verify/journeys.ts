import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { CliError, didYouMean } from './cli.ts';
import { repository } from './instance.ts';

const folder = join(repository, '.claude/skills/verify/features');

export function listJourneys(): string[] {
  return readdirSync(folder)
    .filter((file) => file.endsWith('.md') && file !== 'README.md')
    .map((file) => file.slice(0, -'.md'.length));
}

export type Block = { person: string; on?: string; update?: string; script: string };

const blockHead = /^ (?<person>\w+)(?: on (?<on>\w+))?(?: with update (?<update>\S+))?$/;

export function parseBlocks(text: string, file: string): Block[] {
  return [...text.matchAll(/^```steps\b([^\n]*)\n(.*?)^```$/gms)].map(([, head, script]) => {
    const found = blockHead.exec(head!.trimEnd())?.groups;
    if (!found) {
      throw new CliError(
        `${file} has a block head that cannot be read: "\`\`\`steps${head}".`,
        'Write ```steps <person> [on web|studio] [with update <version>]',
        { exitCode: 2 },
      );
    }
    return { person: found.person!, on: found.on, update: found.update, script: script! };
  });
}

export function readJourney(feature: string): Block[] {
  if (!listJourneys().includes(feature)) {
    const known = listJourneys();
    throw new CliError(
      `There is no journey "${feature}".${didYouMean(feature, known)}`,
      `Journeys: ${known.join(', ')}`,
      {
        exitCode: 2,
      },
    );
  }
  const text = readFileSync(join(folder, `${feature}.md`), 'utf8');
  const blocks = parseBlocks(text, `features/${feature}.md`);
  if (blocks.length === 0) {
    throw new CliError(`features/${feature}.md has no steps block.`, 'Add a block that starts with ```steps gm');
  }
  return blocks;
}
