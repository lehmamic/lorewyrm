import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Readable, Writable } from 'node:stream';

import { printable } from './printable.ts';

const commandTimeoutMs = 60_000;
const closeTimeoutMs = 5000;

type Answer = { id?: number; result?: unknown; error?: { message: string } };
type Waiting = { resolve: (result: unknown) => void; reject: (error: Error) => void };

export type Browser = {
  send: <T = unknown>(method: string, params?: object, sessionId?: string) => Promise<T>;
  close: () => Promise<void>;
};

export function launchBrowser(executable: string): Browser {
  const profile = mkdtempSync(join(tmpdir(), 'lorewyrm-preview-profile-'));
  const child = spawn(
    executable,
    [
      '--headless',
      '--remote-debugging-pipe',
      `--user-data-dir=${profile}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--no-proxy-server',
      '--disable-background-networking',
      '--disable-component-update',
      '--disable-extensions',
      '--disable-sync',
      '--hide-scrollbars',
      '--mute-audio',
      'about:blank',
    ],
    { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] },
  );
  const input = child.stdio[3] as Writable;
  const output = child.stdio[4] as Readable;
  const waiting = new Map<number, Waiting>();
  let failure: Error | undefined;
  let lastWords = '';
  let chunks: Buffer[] = [];
  let lastId = 0;

  const fail = (reason: string) => {
    failure ??= new Error(`${reason}${lastWords ? `\n${printable(lastWords, 1000)}` : ''}`);
    waiting.forEach((command) => command.reject(failure!));
    waiting.clear();
  };
  const exited = new Promise<void>((resolve) => {
    child.on('error', (error) => {
      fail(`${executable} did not start (${error.message}).`);
      resolve();
    });
    child.on('close', () => {
      fail(`${executable} ended unexpectedly.`);
      resolve();
    });
  });
  child.stderr!.on('data', (data: Buffer) => {
    lastWords = `${lastWords}${data.toString('utf8')}`.slice(-1000);
  });
  input.on('error', () => undefined);
  output.on('data', (data: Buffer) => {
    let rest = data;
    for (let end = rest.indexOf(0); end >= 0; end = rest.indexOf(0)) {
      const answer = JSON.parse(Buffer.concat([...chunks, rest.subarray(0, end)]).toString('utf8')) as Answer;
      chunks = [];
      rest = rest.subarray(end + 1);
      const command = answer.id === undefined ? undefined : waiting.get(answer.id);
      if (command) {
        waiting.delete(answer.id!);
        if (answer.error) {
          command.reject(new Error(`The browser refused a command (${answer.error.message}).`));
        } else {
          command.resolve(answer.result);
        }
      }
    }
    chunks.push(rest);
  });

  function send<T>(method: string, params: object = {}, sessionId?: string): Promise<T> {
    if (failure) {
      return Promise.reject(failure);
    }
    const id = (lastId += 1);
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        waiting.delete(id);
        reject(new Error(`The browser did not answer ${method} within ${commandTimeoutMs / 1000} seconds.`));
      }, commandTimeoutMs);
      waiting.set(id, {
        resolve: (result) => {
          clearTimeout(timer);
          resolve(result as T);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
      input.write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
    });
  }

  async function close(): Promise<void> {
    const timer = setTimeout(() => child.kill('SIGKILL'), closeTimeoutMs);
    send('Browser.close').catch(() => child.kill('SIGKILL'));
    await exited;
    clearTimeout(timer);
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }

  return { send, close };
}
