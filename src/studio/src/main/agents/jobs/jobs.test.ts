import { join } from 'node:path';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AgentFailure, AgentId, AgentJobKind } from '../../../preload/agent-api';
import type { AgentAdapter } from '../agent-adapter';
import { noAccess } from '../agent-settings';
import { McpProxy } from '../mcp-proxy';
import type { ProcessListener } from '../setup/start-process';
import { sessionFolders, temporaryFolder } from '../test-dependencies';
import { AgentJobs, type JobOrder, jobTimeoutMs } from './agent-jobs';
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
});
