import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { CliError, type Command, type Options, type Result, script } from './cli.ts';
import { accessToken, askApi, checkFeatureName, drive } from './client.ts';
import { examine } from './doctor.ts';
import { readInstance, requireInstance } from './instance.ts';
import { parsePerson } from './issuer.ts';
import { readJourney } from './journeys.ts';
import { addresses, buildWeb, cleanup, launch, planCleanup, readLog, rebuildServer } from './lifecycle.ts';
import { type DriveReport, renderReport } from './report.ts';
import { setup } from './setup.ts';

const done = (text: string, data: object = {}): Result => ({ ok: true, text, data });

// Loaded only here, so that "setup" and the help also work before the npm packages are there.
const loadSteps = () =>
  import('./steps.ts').catch((error: Error) => {
    throw new CliError(`The steps cannot be loaded: ${error.message}`, `Run: ${script} setup`);
  });

async function driveBlocks(
  feature: string,
  blocks: { person: string; script: string }[],
  { 'dry-run': isDryRun }: Options,
): Promise<{ ok: boolean; text: string; drives: DriveReport[] }> {
  const { parseSteps } = await loadSteps();
  checkFeatureName(feature);
  const parsed = blocks.map(({ person, script: steps }) => ({ person: parsePerson(person), steps: parseSteps(steps) }));
  if (isDryRun) {
    const lines = parsed.flatMap(({ person, steps }) => [`as ${person}`, ...steps.map(({ line }) => `  ${line}`)]);
    return { ok: true, text: `Every step can be read, nothing was run:\n${lines.join('\n')}`, drives: [] };
  }
  const instance = requireInstance();
  const drives: DriveReport[] = [];
  for (const { person, script: steps } of blocks) {
    const report = await drive(instance, feature, person, steps);
    drives.push(report);
    if (!report.ok) {
      break;
    }
  }
  return { ok: drives.every(({ ok }) => ok), text: drives.map(renderReport).join('\n'), drives };
}

const asOne = async (feature: string, steps: string, options: Options): Promise<Result> => {
  const { ok, text, drives } = await driveBlocks(feature, [{ person: options.as, script: steps }], options);
  return { ok, text, data: drives[0] ?? { dryRun: true } };
};

export const commands: Record<string, Command> = {
  setup: {
    group: 'Instance',
    summary: 'installs what a fresh clone or worktree is missing',
    usage: 'setup [--dry-run]',
    help: 'Installs the npm packages (npm ci, only when a version differs) and the headless Chromium, and checks Node, .NET, Docker and\nlsof. Safe to repeat.',
    args: [0, 0],
    options: ['dry-run'],
    run: async (_, { 'dry-run': isDryRun }) => {
      const { requirements, commands: installs } = await setup(isDryRun);
      const lines = requirements.map(({ name }) => `ok   ${name}`);
      const end = isDryRun ? `Would run: ${installs.join('; ')}` : `Everything is there. Next: ${script} launch`;
      return done([...lines, end].join('\n'), { dryRun: isDryRun, requirements, commands: installs });
    },
  },
  launch: {
    group: 'Instance',
    summary: 'builds and starts an isolated app with the sample content',
    usage: 'launch',
    help: 'Takes about 10 seconds. Uses free ports and containers of its own, one instance per checkout. When a step fails, everything is\nstopped again.',
    args: [0, 0],
    options: [],
    run: async () => {
      const found = addresses(await launch());
      return done(`Ready: ${found.web}\nEvidence: ${found.evidence}`, found);
    },
  },
  doctor: {
    group: 'Instance',
    summary: 'is this instance worth driving? Changes nothing',
    usage: 'doctor',
    help: 'Checks processes, ports, containers, health, sign-in, seed, and whether the running build is older than the code. Every problem\ncomes with what to do. Also prints the addresses.',
    args: [0, 0],
    options: [],
    run: async () => {
      const instance = requireInstance();
      const checks = await examine(instance);
      const found = addresses(instance);
      const lines = checks.map(({ name, ok, problem, next }) =>
        ok ? `ok   ${name}` : `FAIL ${name}: ${problem}\n→ ${next}`,
      );
      const places = Object.entries(found).map(([name, place]) => `${name.padEnd(10)}${place}`);
      return {
        ok: checks.every(({ ok }) => ok),
        text: [...lines, '', ...places].join('\n'),
        data: { checks, ...found },
      };
    },
  },
  'rebuild-web': {
    group: 'Instance',
    summary: 'after a change in src/web or src/packages',
    usage: 'rebuild-web',
    help: 'Builds the web app again, about two seconds. Data and sign-in stay. The running app serves the new build at once, so start the\nnext drive with "reload" or "goto".',
    args: [0, 0],
    options: [],
    run: async () => {
      await buildWeb(requireInstance());
      return done('Built. Start the next drive with "reload" or "goto".');
    },
  },
  'rebuild-server': {
    group: 'Instance',
    summary: 'after a change in the .NET projects or src/systems',
    usage: 'rebuild-server [--dry-run]',
    help: 'Stops the server, builds it and the rule plugins and starts it again, about six seconds. Data and sign-in stay. When the build\nfails, the server stays stopped until the next rebuild-server passes.',
    args: [0, 0],
    options: ['dry-run'],
    run: async (_, { 'dry-run': isDryRun }) => {
      const instance = requireInstance();
      if (isDryRun) {
        const stops = instance.processes
          .filter(({ name }) => name === 'server')
          .map(({ name, pid }) => ({ name, pid }));
        const text = `Would stop the server (${stops.map(({ pid }) => pid).join() || 'not running'}), build it and start it again.`;
        return done(text, { dryRun: true, stops });
      }
      await rebuildServer(instance);
      return done('Built and restarted. Start the next drive with "reload" or "goto".');
    },
  },
  logs: {
    group: 'Instance',
    summary: 'end of a log: server, web, harness, seed, build-…',
    usage: 'logs <name> [--lines 40]',
    help: 'Example\n  logs server --lines 80',
    args: [1, 1],
    options: ['lines'],
    run: async ([name], { lines }) => {
      if (!/^[1-9]\d*$/.test(lines)) {
        throw new CliError(`"${lines}" is not a number of lines.`, 'Use a whole number, such as --lines 80.', {
          exitCode: 2,
        });
      }
      const log = readLog(requireInstance(), name!, Number(lines));
      return done(log.lines.join('\n'), log);
    },
  },
  cleanup: {
    group: 'Instance',
    summary: 'stops what launch started, keeps the evidence',
    usage: 'cleanup [--dry-run]',
    help: 'Stops only the processes and containers this instance has recorded and deletes .verify/run. The data of the instance is gone, the\nevidence stays. Safe to repeat.',
    args: [0, 0],
    options: ['dry-run'],
    run: async (_, { 'dry-run': isDryRun }) => {
      const instance = readInstance();
      if (!instance) {
        return done('Nothing to clean up.', { dryRun: isDryRun, processes: [], containers: [] });
      }
      const plan = planCleanup(instance);
      const stops = [...plan.processes.map(({ name, pid }) => `${name} (${pid})`), ...plan.containers].join(', ');
      if (!isDryRun) {
        await cleanup(instance);
      }
      const text = isDryRun
        ? `Would stop ${stops}\nWould delete ${plan.deletes}\nWould keep ${plan.keeps}`
        : `Stopped ${stops}\nEvidence stays in ${plan.keeps}`;
      return done(text, { dryRun: isDryRun, ...plan });
    },
  },
  do: {
    group: 'Drive',
    summary: 'runs single steps, to look around',
    usage: "do '<step>'… [--as <person>] [--feature <name>] [--dry-run]",
    help: `Each step is one argument in single quotes. The browser of a person stays open between calls. All steps are read before the first
one runs. --dry-run only reads them and needs no instance.

Examples
  do signin settle info
  do 'click link /^The Dimming Lamps/' settle 'aria main'
  do network 'click button "Save"' settle network --json`,
    args: [1, Infinity],
    options: ['as', 'feature', 'dry-run'],
    run: (steps, options) => asOne(options.feature, steps.join('\n'), options),
  },
  drive: {
    group: 'Drive',
    summary: 'runs steps from stdin, for a proof',
    usage: "drive <feature> [--as <person>] [--dry-run] <<'STEPS'",
    help: 'One step per line, <feature> names the folder of the evidence. Fails at the first step that fails, and when the page logs an error\nalthough every step passed. --dry-run only reads the steps and needs no instance.',
    args: [1, 1],
    options: ['as', 'dry-run'],
    run: ([feature], options) => {
      if (process.stdin.isTTY) {
        throw new CliError(
          'drive reads its steps from stdin, and there is none.',
          `Usage: ${script} drive my-change <<'STEPS'`,
          {
            exitCode: 2,
          },
        );
      }
      return asOne(feature!, readFileSync(0, 'utf8'), options);
    },
  },
  journey: {
    group: 'Drive',
    summary: 'runs a feature of the map from top to bottom',
    usage: 'journey <feature> [--dry-run]',
    help: 'Runs every steps block of features/<feature>.md. A journey changes data and runs once per launch. --dry-run only reads the steps and\nneeds no instance.',
    args: [1, 1],
    options: ['dry-run'],
    run: async ([feature], options) => {
      const { ok, text, drives } = await driveBlocks(feature!, readJourney(feature!), options);
      const end = options['dry-run']
        ? ''
        : `\nJourney "${feature}" ${ok ? `passed: ${drives.length} blocks.` : 'failed.'}`;
      return { ok, text: text + end, data: { feature, dryRun: options['dry-run'], drives } };
    },
  },
  graphql: {
    group: 'Second view',
    summary: 'asks the API what was stored',
    usage: "graphql <feature> '<query>' ['<variables as JSON>'] [--as <person>] [--dry-run]",
    help: `Also writes the answer to graphql.txt in the evidence. src/schema.graphql lists the fields. A mutation writes data and never replaces
the step you want to prove. --dry-run shows what would be sent.

Example
  graphql my-change '{ myCampaigns { name } }' --as player`,
    args: [2, 3],
    options: ['as', 'dry-run'],
    run: async ([feature, query, json], { as: person, 'dry-run': isDryRun }) => {
      checkFeatureName(feature!);
      parsePerson(person);
      let variables: object;
      try {
        variables = json ? (JSON.parse(json) as object) : {};
      } catch (error) {
        throw new CliError(
          `The variables are not JSON: ${(error as Error).message}`,
          `Pass them in single quotes, such as '{"id":"…"}'.`,
          { exitCode: 2 },
        );
      }
      if (isDryRun) {
        const isMutation = /^\s*mutation\b/m.test(query!);
        const text = `Would send as ${person}, ${isMutation ? 'WRITES data' : 'reads only'}:\n${query}\n${JSON.stringify(variables)}`;
        return done(text, { dryRun: true, person, query, variables, isMutation });
      }
      const instance = requireInstance();
      const { answer, isOk } = await askApi(instance, person, query!, variables);
      const text = JSON.stringify(answer, null, 2);
      const folder = join(instance.evidence, feature!);
      mkdirSync(folder, { recursive: true });
      appendFileSync(join(folder, 'graphql.txt'), `--- as ${person}\n${query}\n${text}\n`);
      if (!isOk) {
        throw new CliError(
          text,
          `Compare the query with src/schema.graphql. When it is right, look at: ${script} logs server`,
          {
            data: { person, ...answer },
          },
        );
      }
      return done(text, { person, ...answer });
    },
  },
  token: {
    group: 'Second view',
    summary: 'access token for MCP, the CLI or the import',
    usage: 'token [--as <person>]',
    help: 'Valid for this instance only. Send it as "Authorization: Bearer <token>".',
    args: [0, 0],
    options: ['as'],
    run: async (_, { as: person }) => {
      const token = await accessToken(requireInstance(), person);
      return done(token, { person, token });
    },
  },
};

export const topics = { steps: async () => (await loadSteps()).describeSteps() };
