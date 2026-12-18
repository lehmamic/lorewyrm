import { type AgentId, type SetupJob, SetupJobError, type SetupJobKind } from '../../../preload/agent-api';
import type { SetupCommand } from '../agent-setup';
import type { Programs } from '../programs';
import { stripAnsi } from '../strip-ansi';
import { type RunningProcess, type StartProcess, startProcess } from './start-process';

export const setupTimeoutMs = 10 * 60_000;
const keptOutputLength = 3_000;

export type SetupJobOrder = {
  kind: SetupJobKind;
  agentId: AgentId;
  command: SetupCommand;
  read?: (output: string) => { loginPage?: string; isCodeWanted: boolean };
  finish: (code: number | null) => Promise<SetupJobError | null>;
};

export class SetupJobs {
  private job: SetupJob | null = null;
  private running: RunningProcess | null = null;
  private loginPage: string | undefined;
  private timer: NodeJS.Timeout | undefined;

  constructor(
    private readonly programs: Pick<Programs, 'environment' | 'platform'>,
    private readonly onChange: () => void,
    private readonly start: StartProcess = startProcess,
  ) {}

  get current(): SetupJob | null {
    return this.job;
  }

  get currentLoginPage(): string | undefined {
    return this.running ? this.loginPage : undefined;
  }

  run({ kind, agentId, command, read, finish }: SetupJobOrder): void {
    if (this.running) {
      throw new Error('Another setup job is running.');
    }
    this.job = { kind, agentId, isRunning: true, output: '', hasLoginPage: false, isCodeWanted: false };
    this.loginPage = undefined;
    const { platform } = this.programs;
    const handle: RunningProcess = this.start(
      command,
      { env: this.programs.environment(), platform },
      {
        onOutput: (text) => {
          if (this.running !== handle || !this.job) {
            return;
          }
          const output = (this.job.output + stripAnsi(text)).slice(-keptOutputLength);
          const found = read?.(output);
          this.loginPage = found?.loginPage ?? this.loginPage;
          this.job = {
            ...this.job,
            output,
            hasLoginPage: this.loginPage !== undefined,
            isCodeWanted: found?.isCodeWanted ?? false,
          };
          this.onChange();
        },
        onExit: (code) => {
          if (this.running !== handle) {
            return;
          }
          clearTimeout(this.timer);
          void finish(code).then(
            (error) => this.endIfCurrent(handle, error),
            () => this.endIfCurrent(handle, SetupJobError.InstallFailed),
          );
        },
      },
    );
    this.running = handle;
    this.timer = setTimeout(() => this.stop(SetupJobError.TooSlow), setupTimeoutMs);
    this.timer.unref?.();
    this.onChange();
  }

  write(text: string): void {
    this.running?.write(text);
  }

  stop(error: SetupJobError = SetupJobError.Cancelled): void {
    const running = this.running;
    if (running) {
      running.kill();
      this.end(error);
    }
  }

  private endIfCurrent(handle: RunningProcess, error: SetupJobError | null): void {
    if (this.running === handle) {
      this.end(error);
    }
  }

  private end(error: SetupJobError | null): void {
    clearTimeout(this.timer);
    this.running = null;
    this.loginPage = undefined;
    if (this.job) {
      const { error: _error, ...job } = this.job;
      this.job = { ...job, isRunning: false, hasLoginPage: false, isCodeWanted: false, ...(error ? { error } : {}) };
    }
    this.onChange();
  }
}
