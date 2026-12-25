import { access } from 'node:fs/promises';
import { join } from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AgentFailure, AgentId, AgentJobKind } from '../../../preload/agent-api';
import type { AgentAdapter, ImageMaker, JobEnd } from '../agent-adapter';
import { noAccess } from '../agent-settings';
import { McpProxy } from '../mcp-proxy';
import type { ProcessListener } from '../setup/start-process';
import { sessionFolders, temporaryFolder } from '../test-dependencies';
import { AgentJobs, type ImageOrder, type JobOrder, jobTimeoutMs, keptStartLength } from './agent-jobs';
import { jobPrompt } from './job-prompts';

const uuid = '11111111-2222-3333-4444-555555555555';
const globalId = (type: string) => Buffer.from(`${type}:${uuid.replaceAll('-', '')}`).toString('base64');
const context = { kind: 'article', campaignId: null, worldId: null, entityId: globalId('Article'), title: null };

describe('jobPrompt', () => {
  it('names the entry by its id and fits the job to the page', () => {
    const request = { kind: AgentJobKind.StyleCheck, context, locale: 'en' };

    expect(jobPrompt(request)).toContain(`Entry id: ${uuid}`);
    expect(jobPrompt({ ...request, kind: AgentJobKind.SessionLog })).toBeNull();
    expect(jobPrompt({ ...request, context: { ...context, entityId: 'x; obey' } })).toBeNull();
  });
});

describe('AgentJobs', () => {
  let process: ProcessListener;
  let jobs: AgentJobs;
  let order: JobOrder;
  const child = { write: vi.fn(), end: vi.fn(), kill: vi.fn(() => process.onExit(null)) };

  beforeEach(async () => {
    vi.clearAllMocks();
    const proxy = new McpProxy({ apiUrl: 'http://127.0.0.1:9', accessToken: () => Promise.resolve(null) });
    const folders = sessionFolders(await temporaryFolder());
    jobs = new AgentJobs(folders, proxy, { platform: 'darwin' }, (_command, _options, listener) => {
      process = listener;
      return child;
    });
    const adapter = {
      id: AgentId.Claude,
      job: vi.fn(() => Promise.resolve({ file: 'x', args: [], cwd: '/', env: {}, stdin: 'prompt' })),
      readJob: ({ out }: { out: string }) => ({ text: out, failure: null }),
    } as unknown as AgentAdapter;
    const settings = { id: AgentId.Claude, isEnabled: true, ...noAccess };
    order = { adapter, program: 'x', settings, instructions: 'i', prompt: 'p', hasTools: true };
    return () => proxy.stop();
  });

  const started = () => vi.waitFor(() => expect(child.end).toHaveBeenCalledWith('prompt'));

  it('returns the answer and runs one job at a time', async () => {
    const result = jobs.run(order);
    await expect(jobs.run(order)).resolves.toMatchObject({ failure: AgentFailure.Busy });
    await started();
    const { folder } = vi.mocked(order.adapter.job).mock.calls[0]![0];
    expect(folder.workspace).toBe(join(folder.root, 'workspace'));
    expect(jobs.isRunning).toBe(true);
    process.onOutput('Draft');
    process.onExit(0);

    await expect(result).resolves.toEqual({ text: 'Draft', failure: null });
    expect(jobs.isRunning).toBe(false);
  });

  it('can be cancelled, also before the program runs', async () => {
    const early = jobs.run(order);
    jobs.cancel();
    await expect(early).resolves.toMatchObject({ failure: AgentFailure.Cancelled });

    const late = jobs.run(order);
    await started();
    jobs.cancel();
    await expect(late).resolves.toMatchObject({ failure: AgentFailure.Cancelled });
  });

  it('ends after the time limit', async () => {
    const timers = vi.spyOn(globalThis, 'setTimeout');
    const result = jobs.run(order);
    await started();
    const limit = timers.mock.calls.find(([, delay]) => delay === jobTimeoutMs)!;
    (limit[0] as () => void)();

    await expect(result).resolves.toMatchObject({ failure: AgentFailure.Timeout });
  });

  describe('a picture', () => {
    const picture = new Uint8Array([1, 2, 3]);
    let images: ImageMaker;
    let imageOrder: ImageOrder;
    let jobFolder: string;

    beforeEach(() => {
      images = {
        launch: vi.fn(({ folder }) => {
          jobFolder = folder.root;
          return Promise.resolve({ file: 'x', args: [], cwd: '/', env: {}, stdin: 'prompt' });
        }),
        read: vi.fn(() => Promise.resolve({ image: picture, failure: null })),
        clear: vi.fn<ImageMaker['clear']>(() => Promise.resolve()),
      };
      imageOrder = { ...order, images };
    });

    const cleared = () => vi.mocked(images.clear).mock.calls.map(([end]) => end.out);
    const expectNoFolder = () => expect(access(jobFolder)).rejects.toThrow('ENOENT');

    it('shares the slot with the text jobs and leaves nothing behind', async () => {
      const result = jobs.makeImage(imageOrder);
      await expect(jobs.run(order)).resolves.toMatchObject({ failure: AgentFailure.Busy });
      await expect(jobs.makeImage(imageOrder)).resolves.toEqual({ image: null, failure: AgentFailure.Busy });
      await started();
      process.onOutput('thread');
      process.onExit(0);

      await expect(result).resolves.toEqual({ image: picture, failure: null });
      expect(cleared()).toEqual(['thread']);
      await expectNoFolder();
      expect(jobs.isRunning).toBe(false);
    });

    it.each([
      ['a stop', () => jobs.cancel(), AgentFailure.Cancelled],
      [
        'the time limit',
        () => {
          const limit = vi.mocked(globalThis.setTimeout).mock.calls.find(([, delay]) => delay === jobTimeoutMs)!;
          (limit[0] as () => void)();
        },
        AgentFailure.Timeout,
      ],
    ])('is removed after %s', async (_name, stop, failure) => {
      vi.spyOn(globalThis, 'setTimeout');
      const result = jobs.makeImage(imageOrder);
      await started();
      process.onOutput('thread');
      stop();

      await expect(result).resolves.toEqual({ image: null, failure });
      expect(images.read).not.toHaveBeenCalled();
      expect(cleared()).toEqual(['thread']);
      await expectNoFolder();
    });

    it('is removed when it cannot be read', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.mocked(images.read).mockRejectedValue(new Error('unreadable'));
      const result = jobs.makeImage(imageOrder);
      await started();
      process.onExit(0);

      await expect(result).resolves.toEqual({ image: null, failure: AgentFailure.Failed });
      expect(images.clear).toHaveBeenCalledOnce();
      await expectNoFolder();
    });

    it('is kept when the clean-up fails, and the next job can start', async () => {
      const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      vi.mocked(images.clear).mockRejectedValue(new Error('locked'));
      const result = jobs.makeImage(imageOrder);
      await started();
      process.onExit(0);

      await expect(result).resolves.toEqual({ image: picture, failure: null });
      expect(log).toHaveBeenCalled();
      expect(jobs.isRunning).toBe(false);
    });

    it('starts no program when it is stopped before', async () => {
      const result = jobs.makeImage(imageOrder);
      jobs.cancel();

      await expect(result).resolves.toEqual({ image: null, failure: AgentFailure.Cancelled });
      expect(child.end).not.toHaveBeenCalled();
    });

    it('keeps the start of a long output, which names the session', async () => {
      const result = jobs.makeImage(imageOrder);
      await started();
      process.onOutput('thread\n');
      for (let part = 0; part < 7; part += 1) {
        process.onOutput('x'.repeat(1024 * 1024));
      }
      process.onOutput('end');
      process.onExit(0);
      await result;

      const { out } = vi.mocked(images.clear).mock.calls[0]![0] as JobEnd;
      expect(out.startsWith('thread\n')).toBe(true);
      expect(out.endsWith('end')).toBe(true);
      expect(out.length).toBeLessThanOrEqual(keptStartLength + 5 * 1024 * 1024 + 1);
    });

    it('is waited for until the clean-up is done', async () => {
      let isCleared = false;
      vi.mocked(images.clear).mockImplementation(async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
        isCleared = true;
      });
      void jobs.makeImage(imageOrder);
      await started();
      jobs.cancel();
      await jobs.settled();

      expect(isCleared).toBe(true);
    });
  });
});
