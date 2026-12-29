import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { buffer } from 'node:stream/consumers';

type Action =
  | { kind: 'view' }
  | { kind: 'list' }
  | { kind: 'search'; text: string; commandId?: string }
  | { kind: 'run'; commandId: string; parameters: Record<string, string> };
export type CreateAppMcp = (
  ask: (sessionId: string, action: Action) => Promise<unknown>,
) => (sessionId: string, body: Buffer) => Promise<{ status: number; body?: unknown }>;

const openCommands = [
  { id: 'article.open', parameter: 'articleId' },
  { id: 'campaign.switch', parameter: 'campaignId' },
  { id: 'character.open', parameter: 'characterId' },
];

// Finds and opens everything by its name: the evals read from the calls what the agent did in the app
export function appStandIn(start: object): (action: Action) => unknown {
  let view = start;
  return (action) => {
    switch (action.kind) {
      case 'view':
        return view;
      case 'list':
        return openCommands.map(({ id }) => ({ id, title: id, parameters: {}, isSearchable: true }));
      case 'search':
        return {
          hits: openCommands
            .filter(({ id }) => !action.commandId || id === action.commandId)
            .map(({ id, parameter }) => ({
              commandId: id,
              title: action.text,
              description: null,
              parameters: { [parameter]: action.text },
            })),
          hasFailed: false,
        };
      case 'run':
        view = { ...start, kind: action.commandId.split('.')[0], title: Object.values(action.parameters)[0] ?? null };
        return view;
    }
  };
}

export async function startApp(createAppMcp: CreateAppMcp, view: object): Promise<{ url: string; stop: () => void }> {
  const answer = appStandIn(view);
  const handle = createAppMcp((_, action) => Promise.resolve(answer(action)));
  const server = createServer((request, response) => {
    void (async () => {
      if (request.method !== 'POST') {
        response.writeHead(405).end();
        return;
      }
      const { status, body } = await handle('eval', await buffer(request));
      response.writeHead(status, { 'Content-Type': 'application/json' }).end(body ? JSON.stringify(body) : undefined);
    })();
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    stop: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
