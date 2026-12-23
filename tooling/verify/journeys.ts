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

export type Block = { person: string; on?: string; script: string };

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
  const blocks = [...text.matchAll(/^```steps (\w+)(?: on (\w+))?\n(.*?)^```$/gms)];
  if (blocks.length === 0) {
    throw new CliError(`features/${feature}.md has no steps block.`, 'Add a block that starts with ```steps gm');
  }
  return blocks.map(([, person, on, script]) => ({ person: person!, on, script: script! }));
}
