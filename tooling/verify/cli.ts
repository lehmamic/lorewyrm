import { parseArgs } from 'node:util';

export const script = 'node tooling/verify/verify.ts';

// Every error says what is wrong and, in "next", what to do instead.
export class CliError extends Error {
  readonly next: string;
  readonly exitCode: number;
  readonly data: object;

  constructor(message: string, next: string, { exitCode = 1, data = {} }: { exitCode?: number; data?: object } = {}) {
    super(message);
    this.next = next;
    this.exitCode = exitCode;
    this.data = data;
  }
}

export type Options = {
  as: string;
  on: string;
  update?: string;
  feature: string;
  only: string;
  lines: string;
  'dry-run': boolean;
};
export type Result = { ok: boolean; text: string; data: object };
export type Command = {
  group: string;
  summary: string;
  usage: string;
  help: string;
  args: [min: number, max: number];
  options: (keyof Options)[];
  run: (args: string[], options: Options) => Promise<Result>;
};

const optionHelp: Record<keyof Options | 'json' | 'help', string> = {
  as: '--as <person>       who does it: gm (default), player or admin',
  on: '--on <surface>      where: web (default) or studio',
  update: '--update <version>  the Studio finds this version as an update, only with --on studio',
  feature: '--feature <name>    folder of the evidence, "scratch" by default',
  only: '--only "<text>"     only the tests with this text in their name',
  lines: '--lines <number>    how many lines, 40 by default',
  'dry-run': '--dry-run           checks and says what would happen, changes nothing',
  json: '--json              prints one JSON object on stdout, always with "ok"',
  help: '--help              this text',
};
const definitions = {
  as: { type: 'string' },
  on: { type: 'string' },
  update: { type: 'string' },
  feature: { type: 'string' },
  only: { type: 'string' },
  lines: { type: 'string' },
  'dry-run': { type: 'boolean' },
  json: { type: 'boolean' },
  help: { type: 'boolean' },
} as const;

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (const [i, letter] of [...a].entries()) {
    const next = [i + 1];
    for (const [j, other] of [...b].entries()) {
      next.push(Math.min(row[j + 1]! + 1, next[j]! + 1, row[j]! + (letter === other ? 0 : 1)));
    }
    row = next;
  }
  return row.at(-1)!;
}

export function didYouMean(name: string, known: string[]): string {
  const [best] = known.map((entry) => ({ entry, away: distance(name, entry) })).sort((a, b) => a.away - b.away);
  return best && best.away <= Math.max(1, Math.floor(best.entry.length / 3)) ? ` Did you mean "${best.entry}"?` : '';
}

export function describeCommands(commands: Record<string, Command>): string {
  const groups = Map.groupBy(Object.entries(commands), ([, { group }]) => group);
  const lines = [...groups].map(
    ([group, entries]) =>
      `${group}\n${entries.map(([name, { summary }]) => `  ${name.padEnd(16)}${summary}`).join('\n')}`,
  );
  return `Drives the real app of this checkout. Usage: ${script} <command>

${lines.join('\n\n')}

More      <command> --help   arguments, options and examples of a command
          help steps         the steps for do, drive and journeys
Output    text, or one JSON object with --json. Progress goes to stderr.
Exit      0 done, 1 failed, 2 wrong call`;
}

export function describeCommand(name: string, { summary, usage, help, options }: Command): string {
  const lines = [...options, 'json' as const, 'help' as const].map((option) => `  ${optionHelp[option]}`);
  return `${name}: ${summary}\n\nUsage: ${script} ${usage}\n\n${help}\n\nOptions\n${lines.join('\n')}`;
}

function readOptions(name: string, command: Command, rest: string[]) {
  const allowed = [...command.options, 'json' as const, 'help' as const];
  const wrongCall = (message: string) =>
    new CliError(message, `Usage: ${script} ${command.usage}\nMore: ${script} ${name} --help`, { exitCode: 2 });
  try {
    return parseArgs({
      args: rest,
      allowPositionals: true,
      options: Object.fromEntries(allowed.map((option) => [option, definitions[option]])),
    });
  } catch (error) {
    const unknown = /Unknown option '(-+[^' ]+)/.exec((error as Error).message)?.[1];
    throw wrongCall(
      unknown
        ? `"${name}" has no option ${unknown}. It has ${allowed.map((option) => `--${option}`).join(', ')}.`
        : (error as Error).message,
    );
  }
}

async function dispatch(argv: string[], commands: Record<string, Command>, topics: Topics): Promise<Result> {
  const position = argv.findIndex((argument) => !argument.startsWith('-'));
  const name = argv[position];
  const rest = argv.toSpliced(position, 1);
  if (name === undefined) {
    const text = describeCommands(commands);
    return { ok: true, text, data: { help: text } };
  }
  if (name === 'help') {
    const topic = rest.find((argument) => !argument.startsWith('-'));
    const text =
      topic === undefined
        ? describeCommands(commands)
        : Object.hasOwn(topics, topic)
          ? await topics[topic]!()
          : Object.hasOwn(commands, topic)
            ? describeCommand(topic, commands[topic]!)
            : undefined;
    if (text === undefined) {
      const known = [...Object.keys(topics), ...Object.keys(commands)];
      throw new CliError(`There is no help for "${topic}".`, `Topics: ${known.join(', ')}`, { exitCode: 2 });
    }
    return { ok: true, text, data: { help: text } };
  }
  if (!Object.hasOwn(commands, name)) {
    const known = Object.keys(commands);
    const next = `Commands: ${known.join(', ')}\nMore: ${script} --help`;
    throw new CliError(`Unknown command "${name}".${didYouMean(name, known)}`, next, { exitCode: 2 });
  }
  const command = commands[name]!;
  const { values, positionals } = readOptions(name, command, rest);
  if (values.help) {
    const text = describeCommand(name, command);
    return { ok: true, text, data: { help: text } };
  }
  const [min, max] = command.args;
  if (positionals.length < min || positionals.length > max) {
    const expected = min === max ? String(min) : max === Infinity ? `at least ${min}` : `${min} to ${max}`;
    throw new CliError(
      `"${name}" takes ${expected} arguments, got ${positionals.length}: ${JSON.stringify(positionals)}`,
      `Usage: ${script} ${command.usage}\nPut an argument with spaces into single quotes. More: ${script} ${name} --help`,
      { exitCode: 2 },
    );
  }
  return command.run(positionals, {
    as: 'gm',
    on: 'web',
    feature: 'scratch',
    only: '',
    lines: '40',
    'dry-run': false,
    ...values,
  });
}

type Topics = Record<string, () => Promise<string>>;
export type Output = { stdout: string; stderr: string; exitCode: number };

export async function runCli(argv: string[], commands: Record<string, Command>, topics: Topics): Promise<Output> {
  const isJson = argv.includes('--json');
  try {
    const { ok, text, data } = await dispatch(argv, commands, topics);
    return { stdout: isJson ? JSON.stringify({ ok, ...data }, null, 2) : text, stderr: '', exitCode: ok ? 0 : 1 };
  } catch (error) {
    const { message } = error as Error;
    const known = error instanceof CliError ? error : null;
    const next = known?.next ?? `Not expected. Run: ${script} doctor`;
    return {
      stdout: isJson ? JSON.stringify({ ok: false, error: message, next, ...known?.data }, null, 2) : '',
      stderr: isJson ? '' : `${message}\n→ ${next}`,
      exitCode: known?.exitCode ?? 1,
    };
  }
}
