import type { AppControlAction } from '../../preload/app-control-api';
import { uuidOfGlobalId } from '../agents/global-id';
import { type Fields, objectOf, textOf } from '../agents/json-fields';

export type AppMcpResponse = { status: number; body?: unknown };

export type AskApp = (sessionId: string, action: AppControlAction) => Promise<unknown>;

const protocolVersions = ['2025-06-18', '2025-03-26', '2024-11-05'];
const maximumTextLength = 200;
const maximumParametersLength = 100_000;
const ErrorCode = { InvalidRequest: -32_600, MethodNotFound: -32_601, InvalidParams: -32_602 };

const text = (description: string) => ({ type: 'string', description });
const schemaOf = (properties: Fields, required: string[] = []) => ({
  type: 'object',
  properties,
  required,
  additionalProperties: false,
});

const tools = [
  {
    name: 'current_view',
    description:
      'What the person sees in the app right now: the page, its campaign, world and entry, the entry in the side panel, and whether an editor holds unsaved input. The ids fit the tools of the data server.',
    inputSchema: schemaOf({}),
    annotations: { readOnlyHint: true },
  },
  {
    name: 'list_commands',
    description:
      'The commands the app offers on the current page, with their parameters. The list changes with the page, so list again after you went to another one. For a command that is searchable, get its parameters from search_commands.',
    inputSchema: schemaOf({}),
    annotations: { readOnlyHint: true },
  },
  {
    name: 'search_commands',
    description:
      'Finds entries, pages and parts of the page by name. Every hit is a command with ready parameters: pass both unchanged to run_command. Ids of the data server do not work as parameters of these commands. When total is larger than the number of hits, there are more: search for a longer name or in one command.',
    inputSchema: schemaOf(
      { text: text('Name or part of it'), command: text('Id of a searchable command, to search only its hits') },
      ['text'],
    ),
    annotations: { readOnlyHint: true },
  },
  {
    name: 'run_command',
    description:
      'Runs a command in the app, visibly for the person, and answers with the new view. Fails when the person took over: then stop and wait for their next message.',
    inputSchema: schemaOf(
      {
        command: text('Id of the command'),
        parameters: { type: 'object', additionalProperties: { type: 'string' }, description: 'Values as text' },
      },
      ['command'],
    ),
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  },
];

const isText = (value: unknown): value is string => typeof value === 'string' && value.length <= maximumTextLength;

function parametersOf(value: unknown): Record<string, string> | null {
  if (value === undefined) {
    return {};
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return null;
  }
  const values = Object.values(value);
  const isValid =
    values.every((entry) => typeof entry === 'string') && JSON.stringify(value).length <= maximumParametersLength;
  return isValid ? (value as Record<string, string>) : null;
}

function actionOf(tool: string, input: Fields): AppControlAction | null {
  switch (tool) {
    case 'current_view':
      return { kind: 'view' };
    case 'list_commands':
      return { kind: 'list' };
    case 'search_commands':
      return isText(input.text) && (input.command === undefined || isText(input.command))
        ? { kind: 'search', text: input.text, commandId: input.command }
        : null;
    default: {
      const parameters = parametersOf(input.parameters);
      return isText(input.command) && parameters ? { kind: 'run', commandId: input.command, parameters } : null;
    }
  }
}

const dataId = (id: unknown) => uuidOfGlobalId(textOf(id) || null) ?? id;

function withDataIds(value: unknown): Fields {
  const view = objectOf(value);
  const { campaignId, worldId, entityId, openEntry } = view;
  return {
    ...view,
    campaignId: dataId(campaignId),
    worldId: dataId(worldId),
    entityId: dataId(entityId),
    openEntry: openEntry ? { ...objectOf(openEntry), id: dataId(objectOf(openEntry).id) } : null,
  };
}

const toolResult = (content: string, isError = false) => ({ content: [{ type: 'text', text: content }], isError });

async function callTool(ask: AskApp, sessionId: string, name: string, input: Fields) {
  const action = actionOf(name, input);
  if (!action) {
    return toolResult(`The arguments of ${name} are not valid.`, true);
  }
  try {
    const result = await ask(sessionId, action);
    const isView = action.kind === 'view' || action.kind === 'run';
    return toolResult(JSON.stringify(isView ? withDataIds(result) : result));
  } catch (error) {
    return toolResult(error instanceof Error ? error.message : 'The app could not do this.', true);
  }
}

export function createAppMcp(ask: AskApp) {
  return async (sessionId: string, body: Buffer): Promise<AppMcpResponse> => {
    let message: unknown;
    try {
      message = JSON.parse(body.toString('utf8'));
    } catch {
      return { status: 400 };
    }
    const { jsonrpc, id, method, params } = objectOf(message);
    if (jsonrpc !== '2.0' || typeof method !== 'string') {
      return { status: 400 };
    }
    if (id === undefined) {
      return { status: 202 };
    }
    if (typeof id !== 'string' && typeof id !== 'number') {
      return {
        status: 400,
        body: { jsonrpc: '2.0', id: null, error: { code: ErrorCode.InvalidRequest, message: 'Invalid id.' } },
      };
    }

    const succeed = (result: unknown): AppMcpResponse => ({ status: 200, body: { jsonrpc: '2.0', id, result } });
    const fail = (code: number, reason: string): AppMcpResponse => ({
      status: 200,
      body: { jsonrpc: '2.0', id, error: { code, message: reason } },
    });
    const fields = objectOf(params);

    switch (method) {
      case 'initialize': {
        const asked = textOf(fields.protocolVersion);
        return succeed({
          protocolVersion: protocolVersions.includes(asked) ? asked : protocolVersions[0],
          capabilities: { tools: {} },
          serverInfo: { name: 'lorewyrm-app', version: '1.0.0' },
        });
      }
      case 'ping':
        return succeed({});
      case 'tools/list':
        return succeed({ tools });
      case 'tools/call': {
        const name = textOf(fields.name);
        return tools.some((tool) => tool.name === name)
          ? succeed(await callTool(ask, sessionId, name, objectOf(fields.arguments)))
          : fail(ErrorCode.InvalidParams, `There is no tool ${name}.`);
      }
      default:
        return fail(ErrorCode.MethodNotFound, `The method ${method} is not supported.`);
    }
  };
}
