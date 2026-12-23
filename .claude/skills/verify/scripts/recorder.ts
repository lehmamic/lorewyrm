import type { Page, Request } from '@playwright/test';

const limit = 500;
const quietFor = 500;

export type Recorder = ReturnType<typeof createRecorder>;

export type RecordedRequest = {
  result: string;
  milliseconds?: number;
  method: string;
  path: string;
  operation?: string;
};
export type RecordedMessage = { type: string; text: string; url?: string };

function describe(request: Request): Omit<RecordedRequest, 'result'> {
  const { pathname, search } = new URL(request.url());
  const operation = /\b(?:query|mutation)\s+(\w+)/.exec(request.postData() ?? '')?.[1];
  return { method: request.method(), path: `${pathname}${search}`, ...(operation ? { operation } : {}) };
}

export const renderRequest = ({ result, milliseconds, method, path, operation }: Partial<RecordedRequest>) =>
  [result, milliseconds === undefined ? undefined : `${milliseconds} ms`, method, path, operation]
    .filter((part) => part !== undefined)
    .join(' ');

export function createRecorder(page: Page) {
  const errors: string[] = [];
  const messages: RecordedMessage[] = [];
  const requests: RecordedRequest[] = [];
  const open = new Map<Request, number>();
  let lastActivity = Date.now();

  const add = <Entry>(list: Entry[], entry: Entry) => {
    list.push(entry);
    if (list.length > limit) {
      list.shift();
    }
  };
  const isData = (request: Request) => ['fetch', 'xhr'].includes(request.resourceType());

  page.on('pageerror', (error) => {
    const text = `Uncaught error: ${error.stack ?? error.message}`;
    errors.push(text);
    add(messages, { type: 'uncaught', text: error.stack ?? error.message });
  });
  page.on('console', (message) => {
    const { url } = message.location();
    add(messages, { type: message.type(), text: message.text(), url });
    // Why: the app asks who is signed in and gets a 401 before the sign-in.
    const isSignedOut = url.endsWith('/bff/user') && message.text().includes('401');
    if (message.type() === 'error' && !isSignedOut) {
      errors.push(`Console error: ${message.text()} (${url})`);
    }
  });
  page.on('request', (request) => {
    if (isData(request)) {
      open.set(request, Date.now());
      lastActivity = Date.now();
    }
  });
  const end = (request: Request, result: string) => {
    const startedAt = open.get(request);
    if (startedAt !== undefined) {
      open.delete(request);
      lastActivity = Date.now();
      add(requests, { result, milliseconds: Date.now() - startedAt, ...describe(request) });
    } else if (!isData(request) && result !== 'done') {
      add(requests, { result, ...describe(request) });
    }
  };
  // The status is known with the response, but the duration only ends with the body.
  const statuses = new WeakMap<Request, number>();
  page.on('response', (response) => statuses.set(response.request(), response.status()));
  page.on('requestfinished', (request) => {
    const status = statuses.get(request) ?? 0;
    end(request, isData(request) || status >= 400 ? String(status) : 'done');
  });
  page.on('requestfailed', (request) => end(request, `failed (${request.failure()?.errorText ?? 'unknown'})`));

  return {
    takeErrors: () => errors.splice(0),
    takeConsole: () => messages.splice(0),
    takeRequests: () => requests.splice(0),
    async waitUntilQuiet(timeout: number) {
      // Counted from now at the earliest, because a click returns before the page has asked for its data.
      const calledAt = Date.now();
      const deadline = calledAt + timeout;
      while (open.size > 0 || Date.now() - Math.max(lastActivity, calledAt) < quietFor) {
        if (Date.now() > deadline) {
          const waiting = [...open.keys()].map(describe);
          const lines = (waiting.length > 0 ? waiting : requests.slice(-5)).map(renderRequest);
          throw new Error(`The page still loads data after ${timeout / 1000} seconds:\n${lines.join('\n')}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    },
  };
}
