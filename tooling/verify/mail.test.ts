import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterEach, describe, expect, it } from 'vitest';

import { findLink } from './mail.ts';
import { parseSteps, runSteps } from './steps.ts';

const text = `Poll night

Open session:
https://app.example/sessions/1

--
Choose which mails you get:
https://app.example/settings/notifications`;

describe('the link of a mail', () => {
  it('is the first one, or the one after a label', () => {
    expect(findLink(text)).toBe('https://app.example/sessions/1');
    expect(findLink(text, 'Choose which mails you get')).toBe('https://app.example/settings/notifications');
  });

  it('is missing with a reason', () => {
    expect(() => findLink('Hello')).toThrow('The mail has no link.');
    expect(() => findLink(text, 'Unsubscribe')).toThrow('no link after "Unsubscribe"');
  });
});

describe('no-mail', () => {
  let server: Server | undefined;

  afterEach(() => server?.close());

  async function run(messages: { ID: string }[]) {
    server = createServer((_, response) => response.end(JSON.stringify({ messages })));
    await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve));
    const mailUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const context = { mailUrl, person: 'player' as const, memory: { kept: new Map() }, folder: '' };
    return runSteps(context as unknown as Parameters<typeof runSteps>[0], parseSteps('no-mail "is cancelled"'));
  }

  it('passes only when nobody wrote to the person about it', async () => {
    expect(await run([])).toEqual([expect.objectContaining({ ok: true })]);
    server?.close();
    expect(await run([{ ID: 'mail-1' }])).toEqual([expect.objectContaining({ ok: false })]);
  });
});
