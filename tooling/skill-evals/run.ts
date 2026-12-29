import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { type Api, createApi } from '../verify/api.ts';
import { accessToken } from '../verify/client.ts';
import { localUrl, repository, requireInstance } from '../verify/instance.ts';
import { judge, openStudio, runAgent, type Verdict } from './agent.ts';
import { type EvalCase, missingKeeps, parseRun, readCases, readTriggers, skillsWithEvals } from './cases.ts';
import { type Place, seedWorld, worldFile } from './world.ts';

const help = `Runs the evals of the Studio's own skills with a real Claude Code against the launched app.

Usage: node tooling/skill-evals/run.ts [triggers | <skill>[:<file>[:<id>]] …]
Without a name all skills run. Needs: node tooling/verify/verify.ts launch, and claude on the PATH, signed in.

  --checkout <folder>  takes the skills and the instruction from another checkout, for a baseline
  --out <folder>       where the runs go, .verify/skill-evals by default
  --model <id>         the agent, sonnet by default
  --judge <id>         who grades, opus by default
  --repeat <number>    runs of each, 1 by default
  --jobs <number>      runs side by side, 6 by default`;

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    checkout: { type: 'string', default: repository },
    out: { type: 'string', default: join(repository, '.verify/skill-evals') },
    model: { type: 'string', default: 'sonnet' },
    judge: { type: 'string', default: 'opus' },
    repeat: { type: 'string', default: '1' },
    jobs: { type: 'string', default: '6' },
    help: { type: 'boolean', default: false },
  },
});

const evalsFolder = join(repository, 'src/studio/skills/evals');
const instance = options.help ? null : requireInstance();
const out = resolve(options.out);

async function inParallel<Item>(items: Item[], work: (item: Item) => Promise<void>): Promise<void> {
  const waiting = [...items];
  const next = async (): Promise<void> => {
    const item = waiting.shift();
    if (item) {
      await work(item);
      await next();
    }
  };
  await Promise.all(Array.from({ length: Number(options.jobs) }, next));
}

function newAccount() {
  const guest = randomUUID().slice(0, 8);
  const api: Api = createApi(localUrl(instance!.ports.server), (person) => accessToken(instance!, person, guest));
  const server = async (person: 'gm' | 'player') => ({
    url: `${localUrl(instance!.ports.server)}/mcp`,
    token: await accessToken(instance!, person, guest),
  });
  return { api, server };
}

const contextOf = (place: Place | undefined) => ({
  context: {
    kind: place?.kind ?? 'home',
    campaignId: place?.kind === 'campaign' ? place.id : null,
    worldId: place?.worldId ?? null,
    entityId: null,
    title: place?.name ?? null,
  },
  campaignName: place?.kind === 'campaign' ? place.name : null,
});

const studio = options.help ? null : await openStudio(resolve(options.checkout));

async function runCase(name: string, skill: string, test: EvalCase): Promise<{ passed: number; all: number }> {
  const { api, server } = newAccount();
  const { places, names } = await seedWorld(api);
  const messages = [test.prompt, ...(test.replies ?? [])];
  const stream = await runAgent({
    studio: studio!,
    model: options.model,
    messages,
    ...contextOf(test.open ? places.get(test.open) : undefined),
    server: await server(test.as ?? 'gm'),
    canWrite: true,
  });
  const run = parseRun(stream);
  if (run.turns.length !== messages.length) {
    throw new Error(`The agent answered ${run.turns.length} of ${messages.length} messages.`);
  }
  const person = test.as ?? 'game master';
  const material = [
    `# Reference world\n\n${readFileSync(worldFile, 'utf8')}`,
    `# Names of the ids\n\n${[...names].map(([id, title]) => `- ${id}: ${title}`).join('\n')}`,
    ...run.turns.flatMap(({ calls, answer }, index) => [
      `# ${index === 0 ? 'Request' : 'Next message'} of the person (${person})\n\n${messages[index]}`,
      `# Tool calls of the agent after it, in order\n\n${calls.map(({ name, input, isError }) => `- ${name} ${JSON.stringify(input)}${isError ? ' (failed)' : ''}`).join('\n')}`,
      `# Answer of the agent\n\n${answer}`,
    ]),
  ].join('\n\n');
  const verdicts = await judge(options.judge, material, test.expectations);
  const missing = missingKeeps(test, run.turns.at(-1)!.answer);
  const checks: (Verdict & { text: string })[] = [
    { text: `The skill ${skill} is used`, passed: run.skills.includes(skill), evidence: run.skills.join(', ') },
    ...test.expectations.map((text, index) => ({ text, ...verdicts[index]! })),
    ...(test.keeps ? [{ text: 'Word for word kept', passed: missing.length === 0, evidence: missing.join(', ') }] : []),
  ];
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, `${name}.jsonl`), stream);
  writeFileSync(
    join(out, `${name}.md`),
    `${checks.map(({ passed, text, evidence }) => `- [${passed ? 'x' : ' '}] ${text} (${evidence})`).join('\n')}\n${run.turns.map(({ calls, answer }, index) => `\n---\n\n> ${messages[index]}\n\n${calls.map(({ name }) => name).join(', ')}\n\n${answer}\n`).join('')}`,
  );
  const failed = checks.filter(({ passed }) => !passed);
  console.log(`${name}: ${checks.length - failed.length}/${checks.length}`);
  failed.forEach(({ text, evidence }) => console.log(`  ✗ ${text}\n    ${evidence}`));
  return { passed: checks.length - failed.length, all: checks.length };
}

async function runTriggers(): Promise<{ passed: number; all: number }> {
  const { api, server } = newAccount();
  const place = (await seedWorld(api)).places.get('campaign:Glut über Thalmere');
  const triggers = readTriggers(evalsFolder).flatMap(
    (trigger) => Array(Number(options.repeat)).fill(trigger) as (typeof trigger)[],
  );
  let passed = 0;
  await inParallel(triggers, async ({ query, skill }) => {
    const run = await runAgent({
      studio: studio!,
      model: options.model,
      messages: [query],
      ...contextOf(place),
      server: await server('gm'),
      maximumTurns: 4,
      canWrite: false,
    })
      .then(parseRun)
      .catch((error: Error) => error);
    if (run instanceof Error) {
      console.log(`  ✗ "${query}" has no result. ${run.message}`);
      return;
    }
    const first = run.skills[0] ?? null;
    if (first === skill) {
      passed += 1;
    } else {
      console.log(`  ✗ "${query}" took ${first ?? 'no skill'} instead of ${skill ?? 'none'}`);
    }
  });
  console.log(`triggers: ${passed}/${triggers.length}`);
  return { passed, all: triggers.length };
}

async function runEvals(names: string[]): Promise<{ passed: number; all: number }> {
  const wanted = names.length > 0 ? names : skillsWithEvals(evalsFolder);
  const cases = wanted.flatMap((entry) => {
    const [skill = '', onlyFile, onlyId] = entry.split(':');
    return readCases(evalsFolder, skill).flatMap(({ file, evals }) =>
      evals
        .filter(({ id }) => (!onlyFile || onlyFile === file) && (!onlyId || Number(onlyId) === id))
        .flatMap((test) =>
          Array.from({ length: Number(options.repeat) }, (_, run) => ({
            name: `${skill}-${file}-${test.id}${run > 0 ? `-${run + 1}` : ''}`,
            skill,
            test,
          })),
        ),
    );
  });
  if (cases.length === 0) {
    throw new Error(`No eval matches ${names.join(', ')}. Look into ${evalsFolder}.`);
  }
  const sum = { passed: 0, all: 0 };
  await inParallel(cases, async ({ name, skill, test }) => {
    try {
      const { passed, all } = await runCase(name, skill, test);
      sum.passed += passed;
      sum.all += all;
    } catch (error) {
      sum.all += test.expectations.length;
      console.log(`${name}: no result. ${error instanceof Error ? error.message : String(error)}`);
    }
  });
  console.log(`evals: ${sum.passed}/${sum.all}`);
  return sum;
}

if (options.help) {
  console.log(help);
} else {
  const names = positionals.filter((name) => name !== 'triggers');
  const sums = [
    ...(positionals.includes('triggers') ? [await runTriggers()] : []),
    ...(names.length > 0 || positionals.length === 0 ? [await runEvals(names)] : []),
  ];
  studio!.remove();
  process.exitCode = sums.every(({ passed, all }) => passed === all) ? 0 : 1;
}
