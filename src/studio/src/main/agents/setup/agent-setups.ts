import {
  type AgentId,
  type AgentQuota,
  AgentState,
  type AgentView,
  type SetupJob,
  SetupJobError,
  SetupJobKind,
} from '../../../preload/agent-api';
import type { AgentDetection, AgentSetup } from '../agent-setup';
import { findLoginLink } from './login-link';
import type { SetupJobs } from './setup-jobs';

export type SetupView = Omit<AgentView, 'settings' | 'canWorkWithoutFiles' | 'canMakeImages'>;

export class AgentSetups {
  private detected = new Map<AgentId, AgentDetection>();
  private checking: Promise<void> | null = null;

  constructor(
    private readonly setups: readonly AgentSetup[],
    private readonly jobs: SetupJobs,
    private readonly openExternally: (url: string) => void,
    private readonly onChange: () => void,
  ) {}

  stateOf(id: AgentId): AgentState {
    return this.detected.get(id)?.state ?? AgentState.Checking;
  }

  programOf(id: AgentId): string | undefined {
    return this.detected.get(id)?.path;
  }

  get job(): SetupJob | null {
    return this.jobs.current;
  }

  check(): Promise<void> {
    this.checking ??= this.detectAll().finally(() => {
      this.checking = null;
    });
    return this.checking;
  }

  view(id: AgentId): SetupView {
    const setup = this.setup(id);
    const detection = this.detected.get(id);
    const update = setup.updateStep(detection?.path ?? setup.command);
    return {
      id,
      label: setup.label,
      program: setup.program,
      minimumVersion: setup.minimumVersion,
      installSource: setup.installSource,
      installCommand: setup.installStep().typed,
      updateCommand: update.typed,
      canUpdateInApp: update.command !== null,
      hasUsage: setup.usage !== undefined,
      models: [...setup.models()],
      efforts: [...setup.efforts],
      isLoginUnknown: false,
      ...(detection ?? { state: AgentState.Checking }),
    };
  }

  install(id: AgentId): void {
    this.jobs.run({
      kind: SetupJobKind.Install,
      agentId: id,
      command: this.setup(id).installStep().command,
      finish: async (code) => {
        await this.recheck();
        if (this.stateOf(id) !== AgentState.Missing) {
          return null;
        }
        return code === 0 ? SetupJobError.NotFoundAfterInstall : SetupJobError.InstallFailed;
      },
    });
  }

  update(id: AgentId): void {
    const { command } = this.setup(id).updateStep(this.installed(id));
    if (!command) {
      throw new Error('This program is updated outside of the app.');
    }
    this.jobs.run({
      kind: SetupJobKind.Update,
      agentId: id,
      command,
      finish: async (code) => {
        await this.recheck();
        if (code !== 0) {
          return SetupJobError.UpdateFailed;
        }
        return this.stateOf(id) === AgentState.TooOld ? SetupJobError.StillTooOld : null;
      },
    });
  }

  login(id: AgentId): void {
    const setup = this.setup(id);
    this.jobs.run({
      kind: SetupJobKind.Login,
      agentId: id,
      command: setup.loginStep(this.installed(id)).command,
      read: (output) => ({
        loginPage: findLoginLink(output, setup.isLoginHost),
        isCodeWanted: setup.isCodeWanted(output),
      }),
      finish: async () => {
        await this.recheck();
        return this.stateOf(id) === AgentState.Ready ? null : SetupJobError.LoginFailed;
      },
    });
  }

  sendLoginCode(code: string): boolean {
    const job = this.jobs.current;
    const cleaned = code.trim();
    if (!job?.isRunning || job.kind !== SetupJobKind.Login || !this.setup(job.agentId).isValidCode(cleaned)) {
      return false;
    }
    this.jobs.write(`${cleaned}\n`);
    return true;
  }

  openLoginPage(): void {
    const page = this.jobs.currentLoginPage;
    if (page) {
      this.openExternally(page);
    }
  }

  cancel(): void {
    this.jobs.stop();
  }

  async usage(id: AgentId): Promise<AgentQuota[]> {
    return this.stateOf(id) === AgentState.Ready ? ((await this.setup(id).usage?.(this.installed(id))) ?? []) : [];
  }

  private async recheck(): Promise<void> {
    await this.checking;
    await this.check();
  }

  private async detectAll(): Promise<void> {
    const found = await Promise.all(
      this.setups.map(async (setup): Promise<[AgentId, AgentDetection]> => {
        try {
          return [setup.id, await setup.detect()];
        } catch (error) {
          return [setup.id, { state: AgentState.Missing, problem: String(error).slice(0, 200) }];
        }
      }),
    );
    this.detected = new Map(found);
    this.onChange();
  }

  private setup(id: AgentId): AgentSetup {
    const setup = this.setups.find((candidate) => candidate.id === id);
    if (!setup) {
      throw new Error(`Unknown agent ${id}.`);
    }
    return setup;
  }

  private installed(id: AgentId): string {
    const path = this.programOf(id);
    if (!path) {
      throw new Error('The program is not installed.');
    }
    return path;
  }
}
