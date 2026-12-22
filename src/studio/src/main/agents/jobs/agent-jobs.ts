import { randomUUID } from 'node:crypto';

import { AgentFailure, type AgentSettings } from '../../../preload/agent-api';
import type { AgentAdapter, JobReply } from '../agent-adapter';
import type { McpProxy } from '../mcp-proxy';
import type { Programs } from '../programs';
import type { SessionFolders } from '../session-folders';
import { type RunningProcess, type StartProcess, startProcess } from '../setup/start-process';

export const jobTimeoutMs = 5 * 60_000;
const maximumOutputLength = 5 * 1024 * 1024;

export type JobOrder = {
  adapter: AgentAdapter;
  program: string;
  settings: AgentSettings;
  instructions: string;
  prompt: string;
  hasTools: boolean;
};

const failed = (failure: AgentFailure): JobReply => ({ text: null, failure });

export class AgentJobs {
  private isBusy = false;
  private stop: ((failure: AgentFailure) => void) | null = null;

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

  async run(order: JobOrder): Promise<JobReply> {
    if (this.isBusy) {
      return failed(AgentFailure.Busy);
    }
    this.isBusy = true;
    const id = randomUUID();
    let wasCancelled = false;
    this.stop = () => {
      wasCancelled = true;
    };
    try {
      const folder = await this.folders.openPrivate(id);
      const mcp = order.hasTools ? await this.proxy.open(id, { isReadOnly: true }) : undefined;
      const { adapter, program, settings, instructions, prompt } = order;
      const { model, effort } = settings;
      const launch = await adapter.job({ program, folder, instructions, prompt, model, effort, mcp });
      return wasCancelled ? failed(AgentFailure.Cancelled) : await this.execute(adapter, launch);
    } catch (error) {
      console.error(`The job of the agent ${order.adapter.id} did not start`, error);
      return failed(AgentFailure.Failed);
    } finally {
      this.stop = null;
      this.proxy.close(id);
      await this.folders.remove(id).catch(() => undefined);
      this.isBusy = false;
    }
  }

  private execute(adapter: AgentAdapter, launch: Awaited<ReturnType<AgentAdapter['job']>>): Promise<JobReply> {
    return new Promise((resolve) => {
      let out = '';
      let error = '';
      let stopped: AgentFailure | null = null;
      const child: RunningProcess = this.start(
        { file: launch.file, args: launch.args },
        { env: launch.env, cwd: launch.cwd, platform: this.programs.platform },
        {
          onOutput: (text) => {
            out = (out + text).slice(-maximumOutputLength);
          },
          onErrorOutput: (text) => {
            error = (error + text).slice(-maximumOutputLength);
          },
          onExit: (code) => {
            clearTimeout(timer);
            resolve(stopped ? failed(stopped) : adapter.readJob({ code, out, error }));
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
