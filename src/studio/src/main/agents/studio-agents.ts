import { join } from 'node:path';

import {
  type AgentAccess,
  type AgentEvent,
  AgentFailure,
  AgentId,
  type AgentImageRequest,
  type AgentImageResult,
  type AgentJobRequest,
  type AgentJobResult,
  type AgentSettings,
  AgentState,
  type AgentsView,
  type AgentTestResult,
} from '../../preload/agent-api';
import { type AskApp, createAppMcp } from '../app-control/app-mcp';
import type { AdapterDependencies, AgentAdapter } from './agent-adapter';
import { type ExecuteGraphQL, lookUpCampaignName } from './agent-context';
import { jobInstructions } from './agent-instructions';
import { chooseAgent, noAccess } from './agent-settings';
import { AgentSettingsStore } from './agent-settings-store';
import { createAntigravityAdapter } from './antigravity/antigravity-adapter';
import { createAntigravitySetup } from './antigravity/antigravity-setup';
import { createClaudeAdapter } from './claude/claude-adapter';
import { createClaudeSetup } from './claude/claude-setup';
import { ClaudeSkillPlugin } from './claude/claude-skill-plugin';
import { createCodexAdapter } from './codex/codex-adapter';
import { createCodexSetup } from './codex/codex-setup';
import { AgentJobs } from './jobs/agent-jobs';
import { imageInstructions, jobPrompt } from './jobs/job-prompts';
import { McpProxy } from './mcp-proxy';
import { createPrograms } from './programs';
import { SearchPath } from './search-path';
import { SessionFolders, skillPluginFolder } from './session-folders';
import { AgentSetups } from './setup/agent-setups';
import { SetupJobs } from './setup/setup-jobs';
import { createSpawnPty, TerminalHost } from './terminal-host';
import { type SelectedAgent, TerminalSessions } from './terminal-sessions';
import { WorkspaceSkills } from './workspace-skills';

export type StudioAgentsOptions = {
  folder: string;
  home: string;
  workspace: string;
  skills: string;
  apiUrl: string;
  searchPath?: string;
  accessToken: () => Promise<string | null>;
  currentUser: () => Promise<string | null>;
  executeGraphQL: ExecuteGraphQL;
  openExternally: (url: string) => void;
  askApp: AskApp;
  emit: (event: AgentEvent) => void;
};

export class StudioAgents {
  readonly setups: AgentSetups;
  readonly sessions: TerminalSessions;
  private readonly settings: AgentSettingsStore;
  private readonly path: SearchPath;
  private readonly setupJobs: SetupJobs;
  private readonly jobs: AgentJobs;
  private readonly host: TerminalHost;
  private readonly proxy: McpProxy;
  private readonly adapters: readonly AgentAdapter[];
  private readonly ready: Promise<void>;

  constructor(private readonly options: StudioAgentsOptions) {
    const { folder, home, emit } = options;
    const { platform } = process;
    const codexHome = join(folder, 'codex');
    const antigravityHome = join(folder, 'antigravity');
    this.settings = new AgentSettingsStore(join(folder, 'settings.json'));
    this.path = new SearchPath({ platform, environment: process.env, home, fixed: options.searchPath });
    const programs = createPrograms(this.path, platform);
    const dependencies: AdapterDependencies = { platform, home, environment: programs.environment };
    const skillPlugin = new ClaudeSkillPlugin(skillPluginFolder(folder), options.workspace);
    this.adapters = [
      createClaudeAdapter(dependencies, skillPlugin),
      createCodexAdapter(dependencies, codexHome),
      createAntigravityAdapter(dependencies, antigravityHome),
    ];
    const emitAgents = () => emit({ type: 'agents', view: this.view() });
    this.setupJobs = new SetupJobs(programs, emitAgents);
    this.setups = new AgentSetups(
      [
        createClaudeSetup(programs),
        createCodexSetup(programs, codexHome),
        createAntigravitySetup(programs, antigravityHome),
      ],
      this.setupJobs,
      options.openExternally,
      emitAgents,
    );
    this.proxy = new McpProxy({
      apiUrl: options.apiUrl,
      accessToken: options.accessToken,
      app: createAppMcp(options.askApp),
    });
    const folders = new SessionFolders(join(folder, 'sessions'), options.workspace);
    const skills = new WorkspaceSkills(options.skills, options.workspace);
    this.host = new TerminalHost(createSpawnPty(platform), {
      onOutput: (sessionId, output) => emit({ type: 'output', sessionId, output }),
      onExit: (id) => this.sessions.ended(id),
    });
    this.sessions = new TerminalSessions({
      file: join(folder, 'sessions.json'),
      platform,
      folders,
      proxy: this.proxy,
      host: this.host,
      provideSkills: () => skills.provide(),
      choose: () => this.choose(),
      select: (id) => this.select(id),
      campaignName: (campaignId) => lookUpCampaignName(options.executeGraphQL, campaignId),
      keepOnly: async (ids) => {
        await Promise.all(this.adapters.map((adapter) => adapter.keepOnly?.(ids)));
      },
      currentUser: options.currentUser,
      onChange: () => void this.emitSessions(),
    });
    this.jobs = new AgentJobs(folders, this.proxy, programs);
    this.ready = Promise.all([this.settings.load(), this.sessions.load(), this.path.load()]).then(() => undefined);
    this.ready
      .then(() => this.setups.check())
      .catch((error: unknown) => console.error('The agents could not be checked', error));
  }

  async whenReady(): Promise<void> {
    await this.ready;
  }

  view(): AgentsView {
    const agents = this.settings.current().map((settings) => ({
      ...this.setups.view(settings.id),
      canWorkWithoutFiles: this.adapterOf(settings.id).supports(noAccess),
      canMakeImages: this.adapterOf(settings.id).images !== undefined,
      settings,
    }));
    const defaultId = this.suitableAgent() ?? this.readyAgent();
    return { agents, defaultId, imageAgentId: this.imageAgent(), job: this.setups.job };
  }

  async check(): Promise<AgentsView> {
    await this.path.load();
    await this.setups.check();
    return this.view();
  }

  async saveSettings(settings: AgentSettings[]): Promise<AgentsView> {
    await this.settings.save(settings);
    const view = this.view();
    this.options.emit({ type: 'agents', view });
    return view;
  }

  async test(id: AgentId): Promise<AgentTestResult> {
    const selected = this.select(id);
    const startedAt = performance.now();
    const finish = (failure: AgentFailure | null): AgentTestResult => ({
      failure,
      durationMs: Math.round(performance.now() - startedAt),
    });
    if (typeof selected === 'string') {
      return finish(selected);
    }
    if (!selected.adapter.supports(noAccess)) {
      return finish(AgentFailure.NeedsMacOs);
    }
    const reply = await this.jobs.run({
      ...selected,
      instructions: 'You are tested for a working connection.',
      prompt: 'Answer with the single word OK.',
      hasTools: false,
    });
    return finish(reply.failure);
  }

  async runJob(request: AgentJobRequest): Promise<AgentJobResult> {
    const prompt = jobPrompt(request);
    const selected = this.choose(noAccess);
    if (typeof selected === 'string' || !prompt) {
      return { text: null, failure: typeof selected === 'string' ? selected : AgentFailure.Failed };
    }
    return this.jobs.run({ ...selected, instructions: jobInstructions(request.locale), prompt, hasTools: true });
  }

  async makeImage({ shape, prompt }: AgentImageRequest): Promise<AgentImageResult> {
    const id = this.imageAgent();
    if (!id) {
      const isOnlyUnsupported = this.readyAgent((candidate) => this.adapterOf(candidate).images !== undefined);
      return { image: null, failure: isOnlyUnsupported ? AgentFailure.NeedsMacOs : AgentFailure.NoAgent };
    }
    const selected = this.select(id);
    if (typeof selected === 'string') {
      return { image: null, failure: selected };
    }
    const { images } = selected.adapter;
    if (!images) {
      return { image: null, failure: AgentFailure.NoAgent };
    }
    return this.jobs.makeImage({ ...selected, images, instructions: imageInstructions(shape), prompt });
  }

  cancelJob(): void {
    this.jobs.cancel();
  }

  async endAll(): Promise<void> {
    this.jobs.cancel();
    await Promise.all([this.jobs.settled(), this.sessions.closeAll()]);
  }

  async stop(): Promise<void> {
    this.setups.cancel();
    await this.endAll();
    await this.proxy.stop();
  }

  get isBusy(): boolean {
    return this.sessions.isBusy || this.jobs.isRunning || (this.setups.job?.isRunning ?? false);
  }

  private async emitSessions(): Promise<void> {
    this.options.emit({ type: 'sessions', sessions: await this.sessions.list() });
  }

  private adapterOf(id: AgentId): AgentAdapter {
    const adapter = this.adapters.find((candidate) => candidate.id === id);
    if (!adapter) {
      throw new Error(`Unknown agent ${id}.`);
    }
    return adapter;
  }

  private readyAgent(isSuitable?: (id: AgentId) => boolean): AgentId | null {
    return chooseAgent(this.settings.current(), (id) => this.setups.stateOf(id), isSuitable);
  }

  private suitableAgent(access?: AgentAccess): AgentId | null {
    return this.readyAgent((id) => {
      const settings = this.settings.current().find((candidate) => candidate.id === id);
      return this.adapterOf(id).supports(access ?? settings ?? noAccess);
    });
  }

  private imageAgent(): AgentId | null {
    return this.readyAgent((id) => {
      const adapter = this.adapterOf(id);
      return adapter.images !== undefined && adapter.supports(noAccess);
    });
  }

  private choose(access?: AgentAccess): SelectedAgent | AgentFailure {
    const id = this.suitableAgent(access);
    if (id) {
      return this.select(id);
    }
    return this.readyAgent() ? AgentFailure.NeedsMacOs : AgentFailure.NoAgent;
  }

  private select(id: AgentId): SelectedAgent | AgentFailure {
    const program = this.setups.programOf(id);
    const settings = this.settings.current().find((candidate) => candidate.id === id);
    if (!program || !settings) {
      return AgentFailure.NotFound;
    }
    const state = this.setups.stateOf(id);
    if (state !== AgentState.Ready) {
      return state === AgentState.LoggedOut ? AgentFailure.LoggedOut : AgentFailure.NotFound;
    }
    return { adapter: this.adapterOf(id), program, settings };
  }
}
