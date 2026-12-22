import { randomUUID } from 'node:crypto';

import {
  type AgentAccess,
  AgentFailure,
  type AgentId,
  type AgentSession,
  type AgentSettings,
  type AgentViewContext,
  type StartSessionRequest,
  type StartSessionResult,
  type TerminalSize,
} from '../../preload/agent-api';
import type { AgentAdapter } from './agent-adapter';
import { isViewContext } from './agent-context';
import { contextLine, sessionInstructions } from './agent-instructions';
import { cleanAccess, isAgentId } from './agent-settings';
import { readJsonFile, writePrivateFile } from './json-file';
import type { McpProxy } from './mcp-proxy';
import { isShim } from './platform-command';
import { isSessionId, type SessionFolders } from './session-folders';
import type { TerminalHost } from './terminal-host';

type StoredSession = {
  id: string;
  agentId: AgentId;
  user: string | null;
  context: AgentViewContext;
  access: AgentAccess;
  title: string;
  isRemoved?: boolean;
};

export type SelectedAgent = { adapter: AgentAdapter; program: string; settings: AgentSettings };

export type TerminalSessionsOptions = {
  file: string;
  platform: NodeJS.Platform;
  folders: SessionFolders;
  proxy: McpProxy;
  host: TerminalHost;
  provideSkills: () => Promise<void>;
  choose: () => SelectedAgent | AgentFailure;
  select: (id: AgentId) => SelectedAgent | AgentFailure;
  campaignName: (campaignId: string | null) => Promise<string | null>;
  keepOnly: (sessionIds: readonly string[]) => Promise<void>;
  currentUser: () => Promise<string | null>;
  onChange: () => void;
};

const pointer = 'Start with the first request in your instructions.';

function isStored(value: unknown): value is StoredSession {
  const session = value as StoredSession | null;
  return (
    isSessionId(session?.id) &&
    isAgentId(session.agentId) &&
    isViewContext(session.context) &&
    typeof session.title === 'string'
  );
}

export class TerminalSessions {
  private sessions: StoredSession[] = [];
  private readonly runs = new Map<string, number>();
  private readonly starting = new Set<string>();
  private generation = 0;
  private pendingStarts = 0;

  constructor(private readonly options: TerminalSessionsOptions) {}

  async load(): Promise<void> {
    const stored = await readJsonFile(this.options.file);
    this.sessions = (Array.isArray(stored) ? stored : [])
      .filter(isStored)
      .filter(({ isRemoved }) => !isRemoved)
      .map((session) => ({ ...session, access: cleanAccess(session.access) }));
    const ids = this.sessions.map(({ id }) => id);
    await this.options.folders.keepOnly(ids);
    await this.options.keepOnly(ids);
  }

  async list(): Promise<AgentSession[]> {
    const user = await this.options.currentUser();
    return this.sessions.filter((session) => !session.isRemoved && session.user === user).map(this.toView);
  }

  get isBusy(): boolean {
    return this.pendingStarts > 0 || this.options.host.hasRunning;
  }

  start(request: StartSessionRequest): Promise<StartSessionResult> {
    return this.whileStarting(() => this.startNew(request));
  }

  resume(id: string, size: TerminalSize, locale: string): Promise<StartSessionResult> {
    return this.whileStarting(() => this.resumeStored(id, size, locale));
  }

  private async whileStarting(start: () => Promise<StartSessionResult>): Promise<StartSessionResult> {
    this.pendingStarts += 1;
    try {
      return await start();
    } finally {
      this.pendingStarts -= 1;
    }
  }

  private async startNew({ context, locale, prompt, size }: StartSessionRequest): Promise<StartSessionResult> {
    const { generation } = this;
    const campaignName = await this.options.campaignName(context.campaignId);
    const selected = this.options.choose();
    if (typeof selected === 'string') {
      return { session: null, failure: selected };
    }
    const session: StoredSession = {
      id: randomUUID(),
      agentId: selected.adapter.id,
      user: await this.options.currentUser(),
      context,
      access: cleanAccess(selected.settings),
      title: context.title ?? campaignName ?? '',
    };
    const result = await this.open(session, selected, campaignName, { locale, prompt, size, generation, isNew: true });
    if (!result.failure) {
      this.sessions = [session, ...this.sessions];
      await this.save();
    }
    return result;
  }

  private async resumeStored(id: string, size: TerminalSize, locale: string): Promise<StartSessionResult> {
    const { generation } = this;
    const session = await this.find(id);
    if (this.options.host.isRunning(id) || this.starting.has(id)) {
      return { session: null, failure: AgentFailure.Busy };
    }
    const campaignName = await this.options.campaignName(session.context.campaignId);
    const selected = this.options.select(session.agentId);
    if (typeof selected === 'string') {
      return { session: null, failure: selected };
    }
    const access = cleanAccess(selected.settings);
    if (!selected.adapter.supports(access)) {
      return { session: null, failure: AgentFailure.NeedsMacOs };
    }
    session.access = access;
    const result = await this.open(session, selected, campaignName, { locale, size, generation, isNew: false });
    await this.save();
    return result;
  }

  async write(id: string, data: string): Promise<void> {
    await this.find(id);
    this.options.host.write(id, data);
  }

  async insertContext(id: string, context: AgentViewContext): Promise<void> {
    await this.find(id);
    this.options.host.write(id, contextLine(context));
  }

  async resize(id: string, size: TerminalSize): Promise<void> {
    await this.find(id);
    this.options.host.resize(id, size);
  }

  async output(id: string) {
    await this.find(id);
    return this.options.host.output(id);
  }

  async close(id: string): Promise<void> {
    await this.find(id);
    await this.options.host.close(id);
  }

  async remove(id: string): Promise<void> {
    const session = await this.find(id);
    session.isRemoved = true;
    await this.save();
    await this.options.host.close(id);
  }

  async restore(id: string): Promise<void> {
    const session = await this.find(id);
    session.isRemoved = false;
    await this.save();
  }

  async closeAll(): Promise<void> {
    this.generation += 1;
    await this.options.host.closeAll();
  }

  ended(id: string): void {
    this.options.proxy.close(id);
    this.options.onChange();
  }

  private async open(
    session: StoredSession,
    { adapter, program, settings }: SelectedAgent,
    campaignName: string | null,
    {
      locale,
      prompt,
      size,
      generation,
      isNew,
    }: { locale: string; prompt?: string; size: TerminalSize; generation: number; isNew: boolean },
  ): Promise<StartSessionResult> {
    const { folders, proxy, host, platform, provideSkills } = this.options;
    const { id, access, context } = session;
    const isPromptInInstructions = prompt !== undefined && isShim(platform, program);
    this.starting.add(id);
    try {
      await provideSkills();
      const request = {
        sessionId: id,
        program,
        access,
        folder: await folders.open(id),
        instructions: sessionInstructions({
          context,
          campaignName,
          access,
          locale,
          request: isPromptInInstructions ? prompt : undefined,
        }),
        prompt: isPromptInInstructions ? pointer : prompt,
        model: settings.model,
        effort: settings.effort,
        mcp: await proxy.open(id, { isReadOnly: false }),
      };
      const launch = await (isNew ? adapter.startSession(request) : adapter.resumeSession(request));
      this.ensureNotEnded(generation);
      await host.open(id, launch, size);
      this.ensureNotEnded(generation);
      this.runs.set(id, (this.runs.get(id) ?? 0) + 1);
      return { session: this.toView(session), failure: null };
    } catch (error) {
      console.error(`The session of the agent ${adapter.id} did not start`, error);
      proxy.close(id);
      await host.close(id);
      if (isNew) {
        await folders.remove(id).catch(() => undefined);
      }
      return { session: null, failure: AgentFailure.Failed };
    } finally {
      this.starting.delete(id);
    }
  }

  private ensureNotEnded(generation: number): void {
    if (generation !== this.generation) {
      throw new Error('The user signed out while the session was starting.');
    }
  }

  private readonly toView = ({ id, agentId, title, context, access }: StoredSession): AgentSession => ({
    id,
    agentId,
    title,
    campaignId: context.campaignId,
    worldId: context.worldId,
    access,
    isRunning: this.options.host.isRunning(id),
    run: this.runs.get(id) ?? 0,
  });

  private async find(id: string): Promise<StoredSession> {
    const user = await this.options.currentUser();
    const session = this.sessions.find((candidate) => candidate.id === id && candidate.user === user);
    if (!session) {
      throw new Error('Unknown session.');
    }
    return session;
  }

  private async save(): Promise<void> {
    await writePrivateFile(this.options.file, JSON.stringify(this.sessions, null, 2));
    this.options.onChange();
  }
}
