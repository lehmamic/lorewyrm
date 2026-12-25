import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type Api, createApi } from './api.ts';
import { type Memory, readAgentPrompt } from './api-steps.ts';
import { readBody } from './issuer.ts';
import { parseSteps, runSteps } from './steps.ts';
import type { Surface } from './surface.ts';

type Sent = { method: string; path: string; type?: string; person: string; body: string };
type Rpc = { method: string; params: { name: string; arguments: { id?: string } } };

let server: Server;
let api: Api;
let folder: string;
const sent: Sent[] = [];

const tools = [
  { name: 'get_world', description: 'Returns a world. More.', inputSchema: { type: 'object', required: ['id'] } },
];

function answerMcp({ method, params }: Rpc) {
  if (method === 'tools/list') {
    return { result: { tools } };
  }
  if (params.arguments.id === undefined) {
    return { result: { isError: true, content: [{ type: 'text', text: "An error occurred invoking 'get_world'." }] } };
  }
  return params.arguments.id === 'secret'
    ? { result: { isError: true, content: [{ type: 'text', text: 'Not found: The world does not exist.' }] } }
    : { result: { content: [{ type: 'text', text: JSON.stringify({ id: params.arguments.id, name: 'Thal' }) }] } };
}

function answerGraphql({ query }: { query: string }) {
  if (query.includes('broken')) {
    return { errors: [{ message: 'The field does not exist.' }] };
  }
  return query.startsWith('mutation')
    ? { data: { rename: { errors: query.includes('"bad"') ? [{ message: 'The name is taken.' }] : null } } }
    : {
        data: {
          worlds: [
            { id: 'w1', name: 'A "B"' },
            { id: 'w2', name: 'Thal' },
          ],
          long: 'x'.repeat(4_000),
        },
      };
}

beforeAll(async () => {
  folder = mkdtempSync(join(tmpdir(), 'verify-api-'));
  server = createServer((request, response) => {
    void readBody(request).then((body) => {
      const { method = '', url: path = '', headers } = request;
      sent.push({ method, path, type: headers['content-type'], person: headers.authorization ?? '', body });
      if (path === '/graphql') {
        response.end(JSON.stringify(answerGraphql(JSON.parse(body) as { query: string })));
      } else if (path === '/realm/.well-known/openid-configuration') {
        const address = `http://localhost:${(server.address() as AddressInfo).port}`;
        response.end(JSON.stringify({ token_endpoint: `${address}/realm/token` }));
      } else if (path === '/realm/token') {
        const claims = Buffer.from(JSON.stringify({ realm_access: { roles: ['package-publisher'] } }));
        response.end(JSON.stringify({ access_token: `header.${claims.toString('base64url')}.signature` }));
      } else if (path.startsWith('/admin/packages')) {
        const failed = body.includes('broken') ? 1 : 0;
        const migration = {
          characters: { ok: 1, failed, waitingForBook: 0 },
          statblocks: { ok: 0, failed: 0 },
          failures: [],
        };
        const answer = { kind: 'plugin', id: 'migrating', version: '1.1.0', status: 'imported' };
        response.end(JSON.stringify({ ...answer, details: { migration } }));
      } else if (path === '/mcp') {
        response.end(`event: message\ndata: ${JSON.stringify(answerMcp(JSON.parse(body) as Rpc))}\n\n`);
      } else if (path === '/admin') {
        response.writeHead(403, { 'content-type': 'application/json' }).end('{"detail":"Only administrators."}');
      } else if (path === '/crash') {
        response.writeHead(500).end('boom');
      } else {
        response.writeHead(200, { 'content-type': 'image/png' }).end('1234');
      }
    });
  });
  await new Promise<void>((resolve) => server.listen(0, 'localhost', resolve));
  const address = `http://localhost:${(server.address() as AddressInfo).port}`;
  api = createApi(address, (person) => `token-${person}`, `${address}/realm`);
});

afterAll(() => {
  server.close();
  rmSync(folder, { recursive: true });
});

async function run(...lines: string[]) {
  const memory: Memory = { kept: new Map() };
  const context = { api, memory, person: 'player' as const, mailUrl: '', folder };
  const results = await runSteps(context, parseSteps(lines.join('\n')));
  return { last: results.at(-1)!, memory };
}

describe('calls', () => {
  it('needs no page and signs in as the person', async () => {
    expect(parseSteps('graphql { worlds { id } }')[0]!.needsPage).toBe(false);
    expect(parseSteps('see h1')[0]!.needsPage).toBe(true);
    expect((await run('graphql { worlds { id } }')).last.ok).toBe(true);
    expect(sent.at(-1)).toMatchObject({ path: '/graphql', person: 'Bearer token-player' });
  });

  it('keeps a value of one answer for the next call and for JSON', async () => {
    const { last, memory } = await run(
      'graphql { worlds { id name } }',
      'keep world worlds "Thal" id',
      'keep name worlds 0 name',
      'mcp get_world {"id":"<name>"}',
      'answer "Thal"',
      'lacks "secret"',
      'graphql query q($id: ID!) { world(id: $id) { id } } variables {"id":"<world>"}',
    );
    expect(last).toMatchObject({ ok: true });
    expect(memory.kept.get('name')).toBe('A "B"');
    expect(JSON.parse(sent.at(-1)!.body)).toMatchObject({ variables: { id: 'w2' } });
  });

  it('lists and describes the tools of MCP', async () => {
    expect((await run('tools')).last.text).toMatch(/^get_world\s+Returns a world\.$/);
    expect((await run('tools get_world')).last.text).toContain('"type": "object"');
  });

  it('sends JSON over HTTP and describes what is no text', async () => {
    expect((await run('http PUT /image {"a":1}')).last.text).toBe('200 image/png\n4 bytes');
    expect(sent.at(-1)).toMatchObject({ method: 'PUT', type: 'application/json', body: '{"a":1}' });
  });

  it('writes a long answer to a file', async () => {
    const { last } = await run('graphql { long }');
    const [file] = (last.data as { files: string[] }).files;
    expect(last.text!.length).toBeLessThan(3_500);
    expect(readFileSync(file!, 'utf8')).toContain('x'.repeat(4_000));
  });
});

describe('the real command', () => {
  const archive = (content: string) => {
    const file = join(folder, `${content}.zip`);
    writeFileSync(file, content);
    return `cli upload ${file} --dry-run`;
  };

  it('signs in as the publisher and answers with its output and exit code', async () => {
    const { last } = await run(archive('sound'), 'answer "exit code 0"');

    expect(last.ok).toBe(true);
    expect(sent.at(-1)).toMatchObject({ path: '/admin/packages?dryRun=true', body: 'sound' });
    expect(sent.at(-2)!.body).toContain('grant_type=client_credentials');
  });

  it('counts an exit code other than 0 as a refusal', async () => {
    const step = archive('broken');

    expect((await run(step)).last).toMatchObject({ ok: false, error: expect.stringContaining('exit code 1') });
    expect((await run(`refused "1 ok, 1 failed" ${step}`, 'answer "exit code 1"')).last.ok).toBe(true);
  });

  it.each(['cli plugin release .', 'cli upload'])('runs nothing but an upload, not "%s"', (step) => {
    expect(() => parseSteps(step)).toThrow('Only "upload <folder|zip>"');
  });
});

describe('a refusal', () => {
  it.each([
    ['graphql { broken }', 'does not exist'],
    ['graphql mutation { rename(name: "bad") { errors { message } } }', 'name is taken'],
    ['mcp get_world {"id":"secret"}', 'Not found'],
    ['http GET /admin', '403'],
  ])('fails "%s", and passes when it is expected', async (call, reason) => {
    expect((await run(call)).last).toMatchObject({ ok: false, error: expect.stringContaining(reason) });
    expect((await run(`refused "${reason}" ${call}`)).last.ok).toBe(true);
    expect((await run(`refused "another reason" ${call}`)).last).toMatchObject({
      ok: false,
      error: expect.stringContaining('another reason'),
    });
  });

  it.each([
    ['refused "x" graphql { worlds }', /was not refused/],
    ['refused "boom" http GET /crash', /answered 500/],
    ['refused "x" mcp get_wrld', /Did you mean "get_world"/],
    ['refused "error occurred" mcp get_world {}', /has no id/],
    ['refused "x" agent get_world', /No agent runs/],
  ])('does not take "%s" for one', async (step, message) => {
    expect((await run(step)).last).toMatchObject({ ok: false, error: expect.stringMatching(message) });
  });
});

describe('a check that cannot pass', () => {
  it.each([
    [['answer "x"'], /no answer yet/],
    [['graphql { worlds }', 'answer "Nowhere"'], /does not contain Nowhere/],
    [['graphql { worlds }', 'lacks "Thal"'], /contains Thal/],
    [['graphql { worlds }', 'keep x worlds "Nowhere" id'], /has no "Nowhere"/],
    [['graphql { worlds }', 'keep x worlds'], /no single value/],
    [['mcp get_world {"id":"<nothing>"}'], /Nothing is kept as <nothing>/],
  ])('%j says why and what to do', async (steps, message) => {
    expect((await run(...steps)).last).toMatchObject({
      ok: false,
      error: expect.stringMatching(message),
      next: expect.stringMatching(/\w/),
    });
  });
});

it.each([
  ['graphql', /query is missing/],
  ['graphql mutation { rename { id } }', /Select: errors/],
  ['graphql { a } variables {nope}', /not JSON/],
  ['mcp', /name of the tool/],
  ['mcp get_world {nope}', /not JSON/],
  ['http FETCH /a', /no method/],
  ['http GET a', /starts with/],
  ['refused graphql { a }', /missing why/],
  ['refused "x" click button', /is no call/],
  ['keep World id', /small letter/],
  ['answer "a" "b"', /Not understood/],
])('refuses "%s" before anything runs', (step, message) => {
  expect(() => parseSteps(step)).toThrow(message);
});

describe('the prompt of a picture', () => {
  const runInStudio = async (agentPrompt: () => string | undefined, ...lines: string[]) => {
    const surface = { name: 'studio', agentPrompt } as unknown as Surface;
    const context = { api, memory: { kept: new Map() }, person: 'player' as const, mailUrl: '', folder, surface };
    return (await runSteps(context, parseSteps(lines.join('\n'), 'studio'))).at(-1)!;
  };

  it('is the answer that "answer" and "lacks" look at', async () => {
    const last = await runInStudio(() => 'A lamp keeper', 'prompt', 'answer "lamp"', 'lacks "secret"');

    expect(last).toMatchObject({ ok: true });
  });

  it('says that there is none', async () => {
    const context = { api, memory: { kept: new Map() }, person: 'player' as const, folder };

    await expect(readAgentPrompt({ ...context, agentPrompt: () => undefined })).rejects.toThrow('no prompt');
  });

  it('is only asked for in the Studio', () => {
    expect(() => parseSteps('prompt')).toThrow(/--on studio/);
  });
});
