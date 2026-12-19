import { describe, expect, it, vi } from 'vitest';

import { type AskApp, createAppMcp } from './app-mcp';

const uuid = '11111111-2222-3333-4444-555555555555';
const globalId = (type: string) => Buffer.from(`${type}:${uuid.replaceAll('-', '')}`).toString('base64');

type Answer = { id: unknown; result?: Record<string, unknown>; error?: { code: number } };

function setUp(ask: AskApp = () => Promise.resolve({})) {
  const handle = createAppMcp(ask);
  const send = (message: unknown) => handle('s1', Buffer.from(JSON.stringify(message)));
  const request = async (method: string, params?: object) =>
    (await send({ jsonrpc: '2.0', id: 7, method, params })).body as Answer;
  const call = async (name: string, input?: object) => {
    const { result } = await request('tools/call', { name, arguments: input });
    const { content, isError } = result as { content: { text: string }[]; isError: boolean };
    return { text: content[0]!.text, isError };
  };
  return { handle, send, request, call };
}

describe('app MCP', () => {
  it('shakes hands, with a version it knows', async () => {
    const { request, send } = setUp();

    expect((await request('initialize', { protocolVersion: '2025-03-26' })).result).toMatchObject({
      protocolVersion: '2025-03-26',
      serverInfo: { name: 'lorewyrm-app' },
    });
    expect((await request('initialize', { protocolVersion: '1999-01-01' })).result).toMatchObject({
      protocolVersion: '2025-06-18',
    });
    expect((await request('ping')).result).toEqual({});
    await expect(send({ jsonrpc: '2.0', method: 'notifications/initialized' })).resolves.toEqual({ status: 202 });
  });

  it('offers four tools, of which only one acts', async () => {
    const { result } = await setUp().request('tools/list');
    const tools = result!.tools as { name: string; annotations: { readOnlyHint: boolean } }[];

    expect(tools.map(({ name, annotations }) => [name, annotations.readOnlyHint])).toEqual([
      ['current_view', true],
      ['list_commands', true],
      ['search_commands', true],
      ['run_command', false],
    ]);
  });

  it('refuses a batch, broken JSON, an unknown method and an unknown tool', async () => {
    const { handle, send, request } = setUp();

    expect((await send([{ jsonrpc: '2.0', id: 1, method: 'ping' }])).status).toBe(400);
    expect((await handle('s1', Buffer.from('{'))).status).toBe(400);
    expect((await send({ jsonrpc: '2.0', id: null, method: 'ping' })).status).toBe(400);
    expect((await request('resources/list')).error?.code).toBe(-32_601);
    expect((await request('tools/call', { name: 'delete_article' })).error?.code).toBe(-32_602);
  });

  it('passes the calls on and names the ids of the view as the data tools expect them', async () => {
    const ask = vi.fn<AskApp>(() =>
      Promise.resolve({
        kind: 'article',
        campaignId: globalId('Campaign'),
        worldId: null,
        entityId: 'dnd-2024:spell:fog',
        openEntry: { kind: 'statblock', id: globalId('Statblock'), title: 'Guard' },
      }),
    );
    const { call } = setUp(ask);

    expect(JSON.parse((await call('current_view')).text)).toEqual({
      kind: 'article',
      campaignId: uuid,
      worldId: null,
      entityId: 'dnd-2024:spell:fog',
      openEntry: { kind: 'statblock', id: uuid, title: 'Guard' },
    });
    await call('list_commands');
    await call('search_commands', { text: 'vex', command: 'article.open' });
    await call('run_command', { command: 'article.open', parameters: { articleId: 'a' } });
    await call('run_command', { command: 'page.back' });

    expect(ask.mock.calls).toEqual([
      ['s1', { kind: 'view' }],
      ['s1', { kind: 'list' }],
      ['s1', { kind: 'search', text: 'vex', commandId: 'article.open' }],
      ['s1', { kind: 'run', commandId: 'article.open', parameters: { articleId: 'a' } }],
      ['s1', { kind: 'run', commandId: 'page.back', parameters: {} }],
    ]);
  });

  it.each([
    ['search_commands', {}],
    ['search_commands', { text: 'x'.repeat(201) }],
    ['run_command', { parameters: {} }],
    ['run_command', { command: 'a', parameters: { count: 1 } }],
    ['run_command', { command: 'a', parameters: ['x'] }],
    ['run_command', { command: 'a', parameters: { content: 'x'.repeat(100_001) } }],
  ])('refuses the arguments of %s before they reach the app (%#)', async (name, input) => {
    const ask = vi.fn<AskApp>();

    await expect(setUp(ask).call(name, input)).resolves.toMatchObject({ isError: true });
    expect(ask).not.toHaveBeenCalled();
  });

  it('tells the agent why the app refused', async () => {
    const { call } = setUp(() => Promise.reject(new Error('The person took over.')));

    await expect(call('run_command', { command: 'a' })).resolves.toEqual({
      text: 'The person took over.',
      isError: true,
    });
  });
});
