import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { type Answer, type Api, type McpClient, RefusedCall } from './api.ts';
import { CliError, didYouMean } from './cli.ts';
import { repository } from './instance.ts';
import type { Person } from './issuer.ts';

// Belongs to a feature, not to a person: what one person creates, another one can look for.
export type Memory = { answer?: Answer; kept: Map<string, string> };
export type ApiContext = {
  api: Api;
  memory: Memory;
  person: Person;
  folder: string;
  // What the running agent of the Studio can reach.
  agent?: () => Promise<McpClient[]>;
  agentPrompt?: () => string | undefined;
};
type Output = { text: string; data?: unknown };
export type ApiRun = (context: ApiContext) => Promise<Output>;
type Call = (context: ApiContext) => Promise<Answer>;

const printedLength = 3_000;
const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

// Kept values are written as <name>. The text is JSON or goes into JSON, so what is inserted is escaped.
export function insertKept({ kept }: Memory, text: string): string {
  return text.replaceAll(/<([a-z][\w-]*)>/g, (_, name: string) => {
    const value = kept.get(name);
    if (value === undefined) {
      const known = [...kept.keys()];
      throw new CliError(
        `Nothing is kept as <${name}>.${didYouMean(name, known)}`,
        `Keep it first, after the call that returns it: keep ${name} … id. Kept: ${known.join(', ') || 'nothing'}`,
      );
    }
    return JSON.stringify(value).slice(1, -1);
  });
}

function checkJson(text: string, what: string): string {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    throw new Error(`${what} is not JSON: ${(error as Error).message}.`, { cause: error });
  }
  if (typeof value !== 'object' || value === null) {
    throw new Error(`${what} is no JSON object.`);
  }
  return text;
}

const splitFirst = (text: string): [string, string] => {
  const [, first = '', rest = ''] = /^(\S*)\s*(.*)$/s.exec(text.trim())!;
  return [first, rest];
};

function parseGraphql(text: string): Call {
  const [, query, variables] = /^(.*?)(?:\s+variables\s+(\{.*\}))?$/s.exec(text.trim())!;
  if (!query) {
    throw new Error('The query is missing.');
  }
  if (query.startsWith('mutation') && !/\berrors\b/.test(query)) {
    throw new Error('A mutation answers 200 also when it was refused. Select: errors { ... on Error { message } }.');
  }
  const json = checkJson(variables ?? '{}', 'What follows "variables"');
  return ({ api, memory, person }) =>
    api.graphql(person, insertKept(memory, query), JSON.parse(insertKept(memory, json)) as object);
}

const parseTool =
  (clientFor: (context: ApiContext, tool: string) => Promise<McpClient>) =>
  (text: string): Call => {
    const [tool, input] = splitFirst(text);
    if (!tool) {
      throw new Error('The name of the tool is missing.');
    }
    const json = checkJson(input || '{}', 'The input of the tool');
    return async (context) => {
      const client = await clientFor(context, tool);
      return client.callTool(tool, JSON.parse(insertKept(context.memory, json)) as object);
    };
  };

async function agentWith({ agent }: ApiContext, tool: string): Promise<McpClient> {
  const clients = (await agent?.()) ?? [];
  const names = await Promise.all(clients.map(async (client) => (await client.listTools()).map(({ name }) => name)));
  const found = clients[names.findIndex((known) => known.includes(tool))];
  if (!found) {
    const known = names.flat();
    throw new CliError(
      known.length === 0
        ? 'No agent runs in the Studio.'
        : `The agent has no tool "${tool}".${didYouMean(tool, known)} Tools: ${known.join(', ')}.`,
      'Start one with --on studio: click button "Agent", click button "Start session".',
    );
  }
  return found;
}

// Loaded late: it needs the npm packages, and most calls send no package.
async function readPackage(path: string) {
  await import('../raw-text-hook.ts');
  const { packageArchive } = await import('../../src/packages/cli/src/upload/package-archive.ts');
  return { type: 'application/zip', content: await packageArchive(resolve(repository, path)) };
}

function parseHttp(text: string): Call {
  const [method, rest] = splitFirst(text);
  const [path, body] = splitFirst(rest);
  if (!methods.includes(method)) {
    throw new Error(`"${method}" is no method. Methods: ${methods.join(', ')}.`);
  }
  if (!path.startsWith('/')) {
    throw new Error('The path starts with "/".');
  }
  const json = body && !body.startsWith('@') ? checkJson(body, 'The body') : undefined;
  return async ({ api, memory, person }) => {
    const content = json
      ? { type: 'application/json', content: insertKept(memory, json) }
      : body
        ? await readPackage(body.slice(1))
        : undefined;
    return api.http(person, method, insertKept(memory, path), content);
  };
}

function parseCli(text: string): Call {
  const args = text.trim().split(/\s+/);
  if (args[0] !== 'upload' || args.length < 2) {
    throw new Error('Only "upload <folder|zip>" runs against the instance.');
  }
  return ({ api }) => api.cli(args);
}

const calls: Record<string, (text: string) => Call> = {
  cli: parseCli,
  graphql: parseGraphql,
  http: parseHttp,
  mcp: parseTool(async ({ api, person }) => api.mcp(person)),
  agent: parseTool(agentWith),
};

function remember({ memory, folder }: ApiContext, answer: Answer): Output {
  memory.answer = answer;
  if (answer.text.length <= printedLength) {
    return { text: answer.text, data: answer.value };
  }
  const answers = join(folder, 'answers');
  mkdirSync(answers, { recursive: true });
  const path = join(answers, `${String(readdirSync(answers).length + 1).padStart(2, '0')}.txt`);
  writeFileSync(path, answer.text);
  return { text: `${answer.text.slice(0, printedLength)}\n     … all of it: ${path}`, data: { files: [path] } };
}

export const parseCall =
  (name: string) =>
  (text: string): ApiRun => {
    const call = calls[name]!(text);
    return async (context) => remember(context, await call(context));
  };

export function parseRefused(expected: string | RegExp, text: string): ApiRun {
  const [name, rest] = splitFirst(text);
  if (!Object.hasOwn(calls, name)) {
    throw new Error(`"${name}" is no call. Calls: ${Object.keys(calls).join(', ')}.`);
  }
  const call = calls[name]!(rest);
  return async (context) => {
    let answer: Answer;
    try {
      answer = await call(context);
    } catch (error) {
      if (!(error instanceof RefusedCall)) {
        throw error;
      }
      if (!matches(error.message, expected)) {
        throw new CliError(
          `Refused for another reason than ${String(expected)}: ${error.message}`,
          'Read the message. A wrong call is refused too, and that proves nothing.',
          { data: {} },
        );
      }
      return remember(context, { text: error.message, value: error.message });
    }
    throw new CliError(`The call was not refused: ${answer.text.slice(0, printedLength)}`, 'Check who may do this.');
  };
}

const matches = (text: string, expected: string | RegExp) =>
  typeof expected === 'string' ? text.includes(expected) : expected.test(text);

export const readAgentPrompt: ApiRun = async (context) => {
  const text = context.agentPrompt?.();
  if (text === undefined) {
    throw new CliError('The stand-in got no prompt for a picture yet.', 'Let it make one and wait for the preview.');
  }
  return remember(context, { text, value: text });
};

function lastAnswer({ memory }: ApiContext): Answer {
  if (!memory.answer) {
    throw new CliError('There is no answer yet.', 'Call graphql, mcp or http first, with the same feature name.');
  }
  return memory.answer;
}

export function checkAnswer(expected: string | RegExp, isWanted: boolean): ApiRun {
  return async (context) => {
    const { text } = lastAnswer(context);
    if (matches(text, expected) !== isWanted) {
      throw new CliError(
        `The answer ${isWanted ? 'does not contain' : 'contains'} ${String(expected)}:\n${text.slice(0, printedLength)}`,
        'Compare the answer with what you expect. Objects are printed with one field per line.',
      );
    }
    return { text: '' };
  };
}

export type PathPart = { key: string } | { entry: string };

// A key goes into an object or list, an entry looks in a list for the object that has this value in one of its fields.
export function keepValue(name: string, path: PathPart[]): ApiRun {
  return async (context) => {
    let value: unknown = lastAnswer(context).value;
    for (const part of path) {
      const found: unknown =
        'key' in part
          ? (value as Record<string, unknown> | null)?.[part.key]
          : Array.isArray(value)
            ? value.find((item) => Object.values((item ?? {}) as object).includes(part.entry))
            : undefined;
      if (found === undefined) {
        const what = 'key' in part ? part.key : JSON.stringify(part.entry);
        const there = JSON.stringify(value)?.slice(0, 500);
        throw new CliError(
          `The answer has no ${what} in: ${there}`,
          'Follow the answer from its first field to the value.',
        );
      }
      value = found;
    }
    if (typeof value === 'object') {
      throw new CliError(
        `This is no single value: ${JSON.stringify(value).slice(0, 500)}`,
        'Go on to a field, such as id.',
      );
    }
    context.memory.kept.set(name, String(value));
    return { text: `     <${name}> = ${String(value)}`, data: { [name]: value } };
  };
}

export async function describeTools({ api, person }: ApiContext, name?: string): Promise<Output> {
  if (name) {
    const tool = await api.mcp(person).findTool(name);
    return { text: `${tool.description}\n${JSON.stringify(tool.inputSchema, null, 2)}`, data: tool };
  }
  const tools = await api.mcp(person).listTools();
  const lines = tools.map((tool) => `${tool.name.padEnd(32)}${(tool.description ?? '').split(/(?<=\.)\s/)[0]}`);
  return { text: lines.join('\n'), data: tools.map((tool) => tool.name) };
}
