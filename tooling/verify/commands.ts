import { readFileSync } from 'node:fs';

import { aspire } from './aspire.ts';
import { CliError, type Command, type Options, type Result, script } from './cli.ts';
import { accessToken, checkFeatureName, drive } from './client.ts';
import { examine } from './doctor.ts';
import { readInstance, requireInstance } from './instance.ts';
import { parsePerson } from './issuer.ts';
import { type Block, readJourney } from './journeys.ts';
import { addresses, buildStudio, buildWeb, cleanup, launch, planCleanup, readLog, rebuildServer } from './lifecycle.ts';
import { type DriveReport, renderReport } from './report.ts';
import { setup } from './setup.ts';
import { planSmoke, runSmoke } from './smoke-tests.ts';
import { parseSurface, parseUpdate } from './surface.ts';

const done = (text: string, data: object = {}): Result => ({ ok: true, text, data });

// Loaded only here, so that "setup" and the help also work before the npm packages are there.
const loadSteps = () =>
  import('./steps.ts').catch((error: Error) => {
    throw new CliError(`The steps cannot be loaded: ${error.message}`, `Run: ${script} setup`);
  });

async function driveBlocks(
  feature: string,
  blocks: Block[],
  { 'dry-run': isDryRun, on }: Options,
): Promise<{ ok: boolean; text: string; drives: DriveReport[] }> {
  const { parseSteps } = await loadSteps();
  checkFeatureName(feature);
  const parsed = blocks.map((block) => {
    const surface = parseSurface(block.on ?? on);
    return {
      person: parsePerson(block.person),
      surface,
      update: parseUpdate(block.update, surface),
      script: block.script,
      steps: parseSteps(block.script, surface),
    };
  });
  if (isDryRun) {
    const lines = parsed.flatMap(({ person, update, steps }) => [
      `as ${person}${update ? ` with update ${update}` : ''}`,
      ...steps.map(({ line }) => `  ${line}`),
    ]);
    return { ok: true, text: `Every step can be read, nothing was run:\n${lines.join('\n')}`, drives: [] };
  }
  const instance = requireInstance();
  const needsStudio = parsed.some(
    ({ surface, steps }) => surface === 'studio' && steps.some(({ needsPage }) => needsPage),
  );
  if (needsStudio && instance.studioBuiltAt === undefined) {
    console.error('Building the Studio …');
    await buildStudio(instance);
  }
  const drives: DriveReport[] = [];
  for (const { person, surface, update, script: steps } of parsed) {
    const report = await drive(instance, { feature, person, surface, update, script: steps });
    drives.push(report);
    if (!report.ok) {
      break;
    }
  }
  return { ok: drives.every(({ ok }) => ok), text: drives.map(renderReport).join('\n'), drives };
}

const asOne = async (feature: string, steps: string, options: Options): Promise<Result> => {
  const block = { person: options.as, update: options.update, script: steps };
  const { ok, text, drives } = await driveBlocks(feature, [block], options);
  return { ok, text, data: drives[0] ?? { dryRun: true } };
};

export const commands: Record<string, Command> = {
  setup: {
    group: 'Instance',
    summary: 'installs what a fresh clone or worktree is missing',
    usage: 'setup [--dry-run]',
    help: 'Installs the npm packages (npm ci, only when a version differs) and the headless Chromium, and checks Node, .NET, Docker and\nthe Aspire CLI. Safe to repeat.',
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
    help: 'Takes about 30 seconds. Aspire starts the server, MongoDB, Mailpit and the built web app from src/DmTool.AppHost, on free ports and with\nempty data, one instance per checkout. The Studio starts with the first drive that uses --on studio. When a step fails, everything is\nstopped again.',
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
    help: 'Checks the resources of Aspire, health, sign-in, seed, and whether the running build is older than the code. Every problem\ncomes with what to do. Also prints the addresses.',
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
  'rebuild-studio': {
    group: 'Instance',
    summary: 'after a change in src/studio or src/packages, for --on studio',
    usage: 'rebuild-studio',
    help: 'Closes the windows of the Studio and builds it again. The next drive with --on studio opens it. Sign-in and settings stay. The\nfirst drive with --on studio builds it by itself.',
    args: [0, 0],
    options: [],
    run: async () => {
      await buildStudio(requireInstance());
      return done('Built. The next drive with --on studio opens the new Studio.');
    },
  },
  'rebuild-server': {
    group: 'Instance',
    summary: 'after a change in the .NET projects or src/systems',
    usage: 'rebuild-server [--dry-run]',
    help: 'Stops the server, builds it and the rule plugins and starts it again, about 15 seconds. Data and sign-in stay. When the build\nfails, the server stays stopped until the next rebuild-server passes.',
    args: [0, 0],
    options: ['dry-run'],
    run: async (_, { 'dry-run': isDryRun }) => {
      const instance = requireInstance();
      if (isDryRun) {
        return done('Would stop the server, build it and start it again.', { dryRun: true });
      }
      await rebuildServer(instance);
      return done('Built and restarted. Start the next drive with "reload" or "goto".');
    },
  },
  logs: {
    group: 'Instance',
    summary: 'end of a log: server, web, mongo, mailpit, harness, studio, build-…',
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
      const log = await readLog(requireInstance(), name!, Number(lines));
      return done(log.lines.join('\n'), log);
    },
  },
  traces: {
    group: 'Instance',
    summary: 'what the server did for each request, with its MongoDB queries',
    usage: 'traces [<trace id>] [--lines 40]',
    help: 'Lists the newest traces of the server. With the id of one it prints its spans: duration and every query. Use it when something is\nslow or asks for data again and again.',
    args: [0, 1],
    options: ['lines'],
    run: async ([id], { lines }) => {
      requireInstance();
      const text = id
        ? await aspire(['otel', 'spans', 'server', '--trace-id', id])
        : await aspire(['otel', 'traces', 'server', '--limit', lines]);
      return done(text.trimEnd(), { traces: text });
    },
  },
  cleanup: {
    group: 'Instance',
    summary: 'stops what launch started, keeps the evidence',
    usage: 'cleanup [--dry-run]',
    help: 'Stops only the AppHost and the processes this instance has recorded and deletes .verify/run. The data of the instance is gone, the\nevidence stays, with all logs and traces in logs/aspire.zip. Safe to repeat.',
    args: [0, 0],
    options: ['dry-run'],
    run: async (_, { 'dry-run': isDryRun }) => {
      const instance = readInstance();
      if (!instance) {
        return done('Nothing to clean up.', { dryRun: isDryRun, processes: [] });
      }
      const plan = planCleanup(instance);
      const stops = [
        ...plan.processes.map(({ name, pid }) => `${name} (${pid})`),
        ...(plan.appHost ? [`AppHost (${plan.appHost})`] : []),
      ].join(', ');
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
    usage: "do '<step>'… [--as <person>] [--on studio] [--update <version>] [--feature <name>] [--dry-run]",
    help: `Each step is one argument in single quotes. The window of a person stays open between calls. All steps are read before the
first one runs. --dry-run only reads them and needs no instance. The Studio knows its update from its start on, so a call with another
--update than the open window, or with none, opens it again. Sign-in and settings stay.

Examples
  do signin settle info
  do 'click link /^The Dimming Lamps/' settle 'aria main'
  do network 'click button "Save"' settle network --json
  do signin info --on studio
  do signin 'goto /settings/updates' 'click button "Check for updates"' --on studio --update 9.9.0
  do 'mcp list_campaigns' 'graphql { myCampaigns { name } }' --as player`,
    args: [1, Infinity],
    options: ['as', 'on', 'update', 'feature', 'dry-run'],
    run: (steps, options) => asOne(options.feature, steps.join('\n'), options),
  },
  drive: {
    group: 'Drive',
    summary: 'runs steps from stdin, for a proof',
    usage: "drive <feature> [--as <person>] [--on studio] [--update <version>] [--dry-run] <<'STEPS'",
    help: 'One step per line, <feature> names the folder of the evidence. Fails at the first step that fails, after a failed "page" only when the\nrest has run, and when the page logs an error although every step passed. --dry-run only reads the steps and needs no instance.',
    args: [1, 1],
    options: ['as', 'on', 'update', 'dry-run'],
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
    usage: 'journey <feature> [--on studio] [--dry-run]',
    help: 'Runs every steps block of features/<feature>.md, in the web app or with --on studio in the Studio. A block can name its own surface and update. A journey changes data and runs once per launch. --dry-run only reads the steps and\nneeds no instance.',
    args: [1, 1],
    options: ['on', 'dry-run'],
    run: async ([feature], options) => {
      const { ok, text, drives } = await driveBlocks(feature!, readJourney(feature!), options);
      const end = options['dry-run']
        ? ''
        : `\nJourney "${feature}" ${ok ? `passed: ${drives.length} blocks.` : 'failed.'}`;
      return { ok, text: text + end, data: { feature, dryRun: options['dry-run'], drives } };
    },
  },
  smoke: {
    group: 'Every page',
    summary: 'opens every page of the web app and the Studio with a stubbed API',
    usage: 'smoke [web] [studio] [inspect-report] [--only "<text>"] [--dry-run]',
    help: `Builds everything and runs the tests in smoke/. Needs no launched app, takes some minutes. Finds pages that crash, log errors or scroll
sideways, also those the map does not cover, and drives the agent panel and the update of the Studio. The API is a stub, so it never
proves that something works with the server. Closes the windows of the Studio of a running instance.

Example
  smoke studio --only "agent"`,
    args: [0, 3],
    options: ['only', 'dry-run'],
    run: async (projects, { only, 'dry-run': isDryRun }) => {
      const plan = planSmoke(projects, only);
      if (isDryRun) {
        return done(`Would run: ${plan.build.join(' ')}\nWould run: ${plan.test.join(' ')}`, { dryRun: true, ...plan });
      }
      return runSmoke(plan);
    },
  },
  token: {
    group: 'Other clients',
    summary: 'access token for the import or an MCP client of your own',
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
