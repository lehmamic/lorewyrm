import { randomUUID } from 'node:crypto';

import { AgentFailure, type AgentImageResult, type AgentSettings } from '../../../preload/agent-api';
import type { AgentAdapter, AgentLaunch, ImageMaker, JobEnd, JobReply, McpAccess } from '../agent-adapter';
import type { McpProxy } from '../mcp-proxy';
import type { Programs } from '../programs';
import type { SessionFolder, SessionFolders } from '../session-folders';
import { type RunningProcess, type StartProcess, startProcess } from '../setup/start-process';

export const jobTimeoutMs = 5 * 60_000;
const maximumOutputLength = 5 * 1024 * 1024;
// An agent names its session first, and the clean-up needs that name however much follows
export const keptStartLength = 64 * 1024;

export type JobOrder = {
  adapter: AgentAdapter;
  program: string;
  settings: AgentSettings;
  instructions: string;
  prompt: string;
  hasTools: boolean;
};

export type ImageOrder = Omit<JobOrder, 'hasTools'> & { images: ImageMaker };

type Work<Reply> = {
  adapter: AgentAdapter;
  hasTools: boolean;
  launch: (folder: SessionFolder, mcp: McpAccess | undefined) => Promise<AgentLaunch>;
  conclude: (end: JobEnd, stopped: AgentFailure | null) => Reply | Promise<Reply>;
  failed: (failure: AgentFailure) => Reply;
};

type Ending = { end: JobEnd; stopped: AgentFailure | null };

const failedJob = (failure: AgentFailure): JobReply => ({ text: null, failure });
const failedImage = (failure: AgentFailure): AgentImageResult => ({ image: null, failure });

function collector() {
  let start = '';
  let rest = '';
  let isCut = false;
  return {
    add(text: string) {
      const free = keptStartLength - start.length;
      start += text.slice(0, free);
      const more = rest + text.slice(free);
      isCut ||= more.length > maximumOutputLength;
      rest = more.slice(-maximumOutputLength);
    },
    text: () => (isCut ? `${start}\n${rest}` : start + rest),
  };
}

export class AgentJobs {
  private isBusy = false;
  private stop: ((failure: AgentFailure) => void) | null = null;
  private current: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly folders: SessionFolders,
    private readonly proxy: McpProxy,
    private readonly programs: Pick<Programs, 'platform'>,
    private readonly start: StartProcess = startProcess,
  ) {}

  get isRunning(): boolean {
    return this.isBusy;
  }

  cancel(): void {
    this.stop?.(AgentFailure.Cancelled);
  }

  async settled(): Promise<void> {
    await this.current;
  }

  run({ adapter, program, settings, instructions, prompt, hasTools }: JobOrder): Promise<JobReply> {
    const { model, effort } = settings;
    return this.runAlone({
      adapter,
      hasTools,
      launch: (folder, mcp) => adapter.job({ program, folder, instructions, prompt, model, effort, mcp }),
      conclude: (end, stopped) => (stopped ? failedJob(stopped) : adapter.readJob(end)),
      failed: failedJob,
    });
  }

  makeImage({ adapter, images, program, settings, instructions, prompt }: ImageOrder): Promise<AgentImageResult> {
    const { model, effort } = settings;
    return this.runAlone({
      adapter,
      hasTools: false,
      launch: (folder) => images.launch({ program, folder, instructions, prompt, model, effort }),
      conclude: async (end, stopped) => {
        try {
          return stopped ? failedImage(stopped) : await images.read(end);
        } finally {
          await images.clear(end).catch((error: unknown) => {
            console.error(`The picture of the agent ${adapter.id} could not be removed`, error);
          });
        }
      },
      failed: failedImage,
    });
  }

  private runAlone<Reply>(work: Work<Reply>): Promise<Reply> {
    if (this.isBusy) {
      return Promise.resolve(work.failed(AgentFailure.Busy));
    }
    this.isBusy = true;
    const reply = this.carryOut(work);
    this.current = reply;
    return reply;
  }

  private async carryOut<Reply>({ adapter, hasTools, launch, conclude, failed }: Work<Reply>): Promise<Reply> {
    const id = randomUUID();
    let wasCancelled = false;
    this.stop = () => {
      wasCancelled = true;
    };
    try {
      const folder = await this.folders.openPrivate(id);
      const mcp = hasTools ? await this.proxy.open(id, { isReadOnly: true }) : undefined;
      const command = await launch(folder, mcp);
      if (wasCancelled) {
        return failed(AgentFailure.Cancelled);
      }
      const { end, stopped } = await this.execute(command);
      return await conclude(end, stopped);
    } catch (error) {
      console.error(`The job of the agent ${adapter.id} failed`, error);
      return failed(AgentFailure.Failed);
    } finally {
      this.stop = null;
      this.proxy.close(id);
      await this.folders.remove(id).catch(() => undefined);
      this.isBusy = false;
    }
  }

  private execute(launch: AgentLaunch): Promise<Ending> {
    return new Promise((resolve) => {
      const out = collector();
      const error = collector();
      let stopped: AgentFailure | null = null;
      const child: RunningProcess = this.start(
        { file: launch.file, args: launch.args },
        { env: launch.env, cwd: launch.cwd, platform: this.programs.platform },
        {
          onOutput: out.add,
          onErrorOutput: error.add,
          onExit: (code) => {
            clearTimeout(timer);
            resolve({ end: { code, out: out.text(), error: error.text() }, stopped });
          },
        },
      );
      this.stop = (failure) => {
        stopped ??= failure;
        child.kill();
      };
      const timer = setTimeout(() => this.stop?.(AgentFailure.Timeout), jobTimeoutMs);
      child.end(launch.stdin ?? '');
    });
  }
}
