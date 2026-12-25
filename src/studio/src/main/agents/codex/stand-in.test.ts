import { spawnSync } from 'node:child_process';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { AgentFailure, AgentId } from '../../../preload/agent-api';
import { noAccess } from '../agent-settings';
import { AgentJobs } from '../jobs/agent-jobs';
import { McpProxy } from '../mcp-proxy';
import { sessionFolders, temporaryFolder } from '../test-dependencies';
import { createCodexAdapter } from './codex-adapter';

const program = resolve(import.meta.dirname, '../../../../../../tooling/verify/fake-agents/codex');
const thread = '01999999-aaaa-bbbb-cccc-0123456789ab';
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);

describe.runIf(process.platform === 'darwin')('the stand-in for Codex', () => {
  async function makeImage(prompt: string, stopAfterMs?: number) {
    const root = await temporaryFolder();
    const loginHome = join(root, 'agents', 'codex');
    const folder = join(loginHome, 'generated_images', thread);
    await mkdir(folder, { recursive: true });
    await writeFile(join(folder, 'picture.png'), png);
    const adapter = createCodexAdapter({ platform: 'darwin', home: homedir(), environment: () => ({}) }, loginHome);
    const proxy = new McpProxy({ apiUrl: 'http://127.0.0.1:9', accessToken: () => Promise.resolve(null) });
    const jobs = new AgentJobs(sessionFolders(root), proxy, { platform: 'darwin' });
    const settings = { id: AgentId.Codex, isEnabled: true, ...noAccess };
    const running = jobs.makeImage({
      adapter,
      images: adapter.images!,
      program,
      settings,
      instructions: 'i',
      prompt,
    });
    if (stopAfterMs) {
      await new Promise((done) => setTimeout(done, stopAfterMs));
      jobs.cancel();
    }
    const reply = await running;
    const received = await readFile(join(loginHome, 'verify-prompt.txt'), 'utf8');
    const isLeft = await access(folder).then(
      () => true,
      () => false,
    );
    return { reply, received, isLeft };
  }

  it('delivers a picture and keeps the prompt', async () => {
    const { reply, received, isLeft } = await makeImage('A lamp keeper\nwith "two" lines: ä');

    expect(reply).toEqual({ image: new Uint8Array(png), failure: null });
    expect(received).toBe('A lamp keeper\nwith "two" lines: ä');
    expect(isLeft).toBe(false);
  }, 20_000);

  it.each([
    ['[used-up]', AgentFailure.UsedUp],
    ['[no-picture]', AgentFailure.NoImage],
  ])(
    'fails on %s and uses no picture up',
    async (marker, failure) => {
      const { reply, isLeft } = await makeImage(`A lamp keeper ${marker}`);

      expect(reply).toEqual({ image: null, failure });
      expect(isLeft).toBe(true);
    },
    20_000,
  );

  it('can be stopped while it works, and its picture is removed', async () => {
    const { reply, isLeft } = await makeImage('A lamp keeper', 1_500);

    expect(reply).toEqual({ image: null, failure: AgentFailure.Cancelled });
    expect(isLeft).toBe(false);
  }, 20_000);

  it('answers the checks of the Studio', () => {
    expect(spawnSync(program, ['--version'], { encoding: 'utf8' }).stdout).toBe('codex-cli 0.179.0\n');
    expect(spawnSync(program, ['login', 'status']).status).toBe(0);
  });
});
