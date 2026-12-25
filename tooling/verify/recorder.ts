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

type Description = Omit<RecordedRequest, 'result' | 'milliseconds'>;

function describe(method: string, url: string, body: string): Description {
  const { pathname, search } = new URL(url);
  const operation = /\b(?:query|mutation)\s+(\w+)/.exec(body)?.[1];
  return { method, path: `${pathname}${search}`, ...(operation ? { operation } : {}) };
}

const describeRequest = (request: Request) => describe(request.method(), request.url(), request.postData() ?? '');

export const renderRequest = ({ result, milliseconds, method, path, operation }: Partial<RecordedRequest>) =>
  [result, milliseconds === undefined ? undefined : `${milliseconds} ms`, method, path, operation]
    .filter((part) => part !== undefined)
    .join(' ');

export function createRecorder(page: Page) {
  const errors: string[] = [];
  const messages: RecordedMessage[] = [];
  const requests: RecordedRequest[] = [];
  const open = new Map<unknown, { startedAt: number; description: Description }>();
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
  page.on('crash', () => errors.push('The page crashed.'));

  const begin = (key: unknown, description: Description) => {
    open.set(key, { startedAt: Date.now(), description });
    lastActivity = Date.now();
  };
  const finish = (key: unknown, result: string) => {
    const started = open.get(key);
    if (started) {
      open.delete(key);
      lastActivity = Date.now();
      add(requests, { result, milliseconds: Date.now() - started.startedAt, ...started.description });
    }
  };

  page.on('request', (request) => {
    if (isData(request)) {
      begin(request, describeRequest(request));
    }
  });
  const end = (request: Request, result: string) => {
    if (isData(request)) {
      finish(request, result);
    } else if (result !== 'done') {
      add(requests, { result, ...describeRequest(request) });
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
    // For a surface that loads its data outside the page.
    begin: (key: unknown, method: string, url: string, body: string) => begin(key, describe(method, url, body)),
    finish,
    addMessage: (message: RecordedMessage) => {
      add(messages, message);
      if (message.type === 'error') {
        errors.push(`Error in the ${message.url}: ${message.text}`);
      }
    },
    takeErrors: () => errors.splice(0),
    takeErrorsMatching: (expected: string | RegExp) => {
      const isExpected = (error: string) =>
        typeof expected === 'string' ? error.includes(expected) : error.search(expected) >= 0;
      const found = errors.filter(isExpected);
      errors.splice(0, errors.length, ...errors.filter((error) => !isExpected(error)));
      return found;
    },
    takeConsole: () => messages.splice(0),
    takeRequests: () => requests.splice(0),
    async waitUntilQuiet(timeout: number) {
      // Counted from now at the earliest, because a click returns before the page has asked for its data.
      const calledAt = Date.now();
      const deadline = calledAt + timeout;
      while (open.size > 0 || Date.now() - Math.max(lastActivity, calledAt) < quietFor) {
        if (Date.now() > deadline) {
          const waiting = [...open.values()].map(({ description }) => description);
          const lines = (waiting.length > 0 ? waiting : requests.slice(-5)).map(renderRequest);
          throw new Error(`The page still loads data after ${timeout / 1000} seconds:\n${lines.join('\n')}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
    },
  };
}
