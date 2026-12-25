import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout } from 'node:timers/promises';

import { describe, expect, it } from 'vitest';

import { expectDisplay, prepareStandInPictures, readStandInPrompt, waitForFreeSignInPort } from './studio-surface.ts';

async function occupyPort(): Promise<{ server: Server; port: number }> {
  const server = createServer();
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  if (address === null || typeof address === 'string') {
    throw new Error('The server has no port.');
  }
  return { server, port: address.port };
}

describe('the display of the Studio', () => {
  it('is asked for on Linux only', () => {
    expect(() => expectDisplay('linux', {})).toThrow(/Xvfb :99/);
    expect(() => expectDisplay('linux', { DISPLAY: ':99' })).not.toThrow();
    expect(() => expectDisplay('darwin', {})).not.toThrow();
  });
});

describe('the port of the Studio sign-in', () => {
  it('is waited for while another sign-in holds it', async () => {
    const { server, port } = await occupyPort();
    let isFree = false;
    const waiting = waitForFreeSignInPort({ port, timeout: 10_000 }).then(() => (isFree = true));
    await setTimeout(700);
    expect(isFree).toBe(false);
    server.close();
    await waiting;
    expect(isFree).toBe(true);
  }, 20_000);

  it('gives up after the time it was given', async () => {
    const { server, port } = await occupyPort();
    try {
      await expect(waitForFreeSignInPort({ port, timeout: 600 })).rejects.toThrow(
        `Port ${port} is in use: another Studio on this computer is signing in at the moment.`,
      );
    } finally {
      server.close();
    }
  }, 20_000);
});

describe('the stand-in for Codex', () => {
  it('has pictures to hand out again after some were used up', () => {
    const userData = mkdtempSync(join(tmpdir(), 'verify-studio-'));
    const pictures = join(userData, 'agents/codex/generated_images');
    try {
      prepareStandInPictures(userData);
      const [first, ...others] = readdirSync(pictures);
      expect(others).toHaveLength(19);
      expect(
        readFileSync(join(pictures, first!, 'picture.png'))
          .subarray(1, 4)
          .toString(),
      ).toBe('PNG');

      rmSync(join(pictures, first!), { recursive: true });
      prepareStandInPictures(userData);
      expect(readdirSync(pictures)).toHaveLength(20);
    } finally {
      rmSync(userData, { recursive: true });
    }
  });

  it('keeps the prompt where a step reads it', () => {
    const userData = mkdtempSync(join(tmpdir(), 'verify-studio-'));
    try {
      expect(readStandInPrompt(userData)).toBeUndefined();
      mkdirSync(join(userData, 'agents/codex'), { recursive: true });
      writeFileSync(join(userData, 'agents/codex/verify-prompt.txt'), 'A lamp keeper');
      expect(readStandInPrompt(userData)).toBe('A lamp keeper');
    } finally {
      rmSync(userData, { recursive: true });
    }
  });
});
