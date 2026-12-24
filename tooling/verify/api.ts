import { execFile } from 'node:child_process';

import { CliError, didYouMean, script } from './cli.ts';
import { repository } from './instance.ts';
import { type Person, publisher } from './issuer.ts';

export type Answer = { text: string; value: unknown };
export type Tool = { name: string; description?: string; inputSchema: { required?: string[] } };
type ToolResult = { content: { type: string; text?: string }[]; structuredContent?: unknown; isError?: boolean };

// The app understood the call and said no. Everything else is a broken instance or a wrong call.
export class RefusedCall extends CliError {}

const refusedNext = `When it has to be refused, write: refused "<part of the message>" <call>. Otherwise correct the call, or look at: ${script} logs server`;
const isEmpty = (value: unknown) => !Array.isArray(value) || value.length === 0;

function parseBody(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

const answerOf = (value: unknown): Answer => ({
  value,
  text: typeof value === 'string' ? value : JSON.stringify(value, null, 2),
});

type Request = RequestInit & { headers: Record<string, string> };

export function createMcpClient(post: (init: Request) => Promise<Response>) {
  async function ask<Result>(method: string, params: object): Promise<Result> {
    const response = await post({
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    const body = await response.text();
    const message = body
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice('data:'.length))
      .at(-1);
    const { result, error } = parseBody(message ?? body) as { result?: Result; error?: { message: string } };
    if (!result) {
      throw new RefusedCall(error?.message ?? `${response.status} ${body}`, refusedNext);
    }
    return result;
  }

  async function listTools(): Promise<Tool[]> {
    return (await ask<{ tools: Tool[] }>('tools/list', {})).tools;
  }

  async function findTool(name: string): Promise<Tool> {
    const tools = await listTools();
    const tool = tools.find((entry) => entry.name === name);
    if (!tool) {
      const suggestion = didYouMean(
        name,
        tools.map((entry) => entry.name),
      );
      throw new CliError(`There is no MCP tool "${name}".${suggestion}`, 'List them with the step: tools');
    }
    return tool;
  }

  async function callTool(name: string, input: object): Promise<Answer> {
    const { inputSchema } = await findTool(name);
    const result = await ask<ToolResult>('tools/call', { name, arguments: input });
    const text = result.content.map((part) => part.text ?? `[${part.type}]`).join('\n');
    // The server says so when the tool threw something it did not expect, also when an argument is missing.
    if (result.isError && /^An error occurred invoking '[^']*'\.$/.test(text)) {
      const missing = (inputSchema.required ?? []).filter((field) => !Object.hasOwn(input, field));
      throw new CliError(
        `${text}${missing.length > 0 ? ` The input has no ${missing.join(', ')}.` : ''}`,
        `The server gives no reason. Compare the input with the step: tools ${name}. Then look at: ${script} logs server`,
      );
    }
    if (result.isError) {
      throw new RefusedCall(text, `${refusedNext}`);
    }
    return answerOf(result.structuredContent ?? parseBody(text));
  }

  return { listTools, findTool, callTool };
}
export type McpClient = ReturnType<typeof createMcpClient>;

export function createApi(
  serverUrl: string,
  tokenOf: (person: Person) => string | Promise<string>,
  issuerUrl?: string,
) {
  async function send(person: Person, path: string, init: RequestInit & { headers?: Record<string, string> }) {
    const headers = { ...init.headers, authorization: `Bearer ${await tokenOf(person)}` };
    const response = await fetch(new URL(path, serverUrl), { ...init, headers, redirect: 'manual' }).catch(
      (error: Error) => {
        throw new CliError(`The server does not answer: ${error.message}`, `Run: ${script} doctor`);
      },
    );
    if (response.status >= 500) {
      throw new CliError(
        `The server answered ${response.status}: ${await response.text()}`,
        `Look at: ${script} logs server`,
      );
    }
    return response;
  }

  async function graphql(person: Person, query: string, variables: object = {}): Promise<Answer> {
    const response = await send(person, '/graphql', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ query, variables }),
    });
    const { data, errors } = (await response.json()) as { data?: Record<string, unknown> | null; errors?: unknown[] };
    if (!response.ok || errors) {
      throw new RefusedCall(
        JSON.stringify(errors ?? response.status, null, 2),
        `Compare the query with src/schema.graphql. ${refusedNext}`,
      );
    }
    // A mutation reports what it refused inside its payload, with status 200.
    const refused = Object.values(data ?? {}).filter(
      (field) => !isEmpty((field as { errors?: unknown } | null)?.errors),
    );
    if (refused.length > 0) {
      throw new RefusedCall(JSON.stringify(refused, null, 2), refusedNext);
    }
    return answerOf(data);
  }

  async function http(
    person: Person,
    method: string,
    path: string,
    body?: { type: string; content: string | Uint8Array<ArrayBuffer> },
  ): Promise<Answer> {
    const response = await send(person, path, {
      method,
      ...(body ? { headers: { 'content-type': body.type }, body: body.content } : {}),
    });
    const type = response.headers.get('content-type') ?? 'no content type';
    const bytes = await response.arrayBuffer();
    const isText = /json|text|xml|javascript/.test(type) || bytes.byteLength === 0;
    const text = isText ? new TextDecoder().decode(bytes) : `${bytes.byteLength} bytes`;
    const status = `${response.status} ${type}`;
    if (!response.ok) {
      throw new RefusedCall(`${status}\n${text}`, refusedNext);
    }
    const value = parseBody(text);
    return { value, text: `${status}\n${answerOf(value).text}` };
  }

  const mcp = (person: Person) => createMcpClient((init) => send(person, '/mcp', init));

  function cli(args: string[]): Promise<Answer> {
    if (!issuerUrl) {
      return Promise.reject(new CliError('There is no issuer for the command.', `Run: ${script} doctor`));
    }
    const env = {
      ...process.env,
      LOREWYRM_API_URL: serverUrl,
      LOREWYRM_ISSUER: issuerUrl,
      LOREWYRM_PUBLISHER_SECRET: publisher.secret,
    };
    const options = { cwd: repository, env, timeout: 120_000 };
    return new Promise((resolve, reject) => {
      execFile(process.execPath, ['tooling/lorewyrm.ts', ...args], options, (error, stdout, stderr) => {
        const exitCode = error ? error.code : 0;
        if (typeof exitCode !== 'number') {
          reject(new CliError(`The command did not end: ${error?.message}`, `Run: ${script} doctor`));
          return;
        }
        const answer = answerOf(`${stdout}${stderr}exit code ${exitCode}`);
        if (exitCode === 0) {
          resolve(answer);
        } else {
          reject(new RefusedCall(answer.text, refusedNext));
        }
      });
    });
  }

  return { graphql, mcp, http, cli };
}
export type Api = ReturnType<typeof createApi>;
