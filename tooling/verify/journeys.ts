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

const featureSections = ['Sub-features', 'How to get to it (user POV)', 'Driving it with verify.ts', 'Gotchas'];

export function findMapProblems(index: string, features: ReadonlyMap<string, string>): string[] {
  const rows = [...index.matchAll(/^\| (\d+) \| \[[^\]]+\]\(([\w-]+)\.md\)/gm)].map(([, number, name]) => ({
    number,
    name: name!,
  }));
  const listed = rows.map(({ name }) => name);
  return [
    ...rows
      .filter(({ number }, position) => Number(number) !== position + 1)
      .slice(0, 1)
      .map(
        ({ name, number }) => `README.md: ${name} has the number ${number}. Number the features 1, 2, 3 without a gap.`,
      ),
    ...[...features.keys()]
      .filter((name) => listed.filter((other) => other === name).length !== 1)
      .map((name) => `README.md: list ${name}.md exactly once.`),
    ...listed
      .filter((name) => !features.has(name))
      .map((name) => `README.md: ${name}.md does not exist. Remove its row.`),
    ...[...features]
      .filter(([, text]) => {
        const sections = [...text.replace(/^```[^]*?^```/gm, '').matchAll(/^## (.+)$/gm)].map(([, title]) => title);
        return sections.join('\n') !== featureSections.join('\n');
      })
      .map(([name]) => `${name}.md: use exactly the sections ${featureSections.join(', ')}, in this order.`),
  ];
}

export function readMapProblems(): string[] {
  const read = (name: string) => readFileSync(join(folder, `${name}.md`), 'utf8');
  return findMapProblems(read('README'), new Map(listJourneys().map((name) => [name, read(name)])));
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
