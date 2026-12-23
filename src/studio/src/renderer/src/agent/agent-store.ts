import type { CurrentView, PlatformStorage } from '@lorewyrm/shared';

import {
  type AgentEvent,
  AgentFailure,
  type AgentJobKind,
  type AgentJobResult,
  type AgentSession,
  type AgentSettings,
  type AgentsView,
  type StartSessionResult,
  type StudioAgentsApi,
  type TerminalOutput,
  type TerminalSize,
} from '../../../preload/agent-api';
import { SteeringStore } from '../app-control/steering-store';

export const panelLimits = { min: 340, initial: 460, max: 900 };

export type AgentJobState = { kind: AgentJobKind; title: string | null; result: AgentJobResult | null };

export type AgentState = {
  view: AgentsView | null;
  sessions: AgentSession[];
  selectedId: string | null;
  isOpen: boolean;
  width: number;
  isStarting: boolean;
  failure: AgentFailure | null;
  job: AgentJobState | null;
  focusRequests: number;
};

type AgentRun = Pick<AgentSession, 'id' | 'run'>;
type OutputListener = (output: TerminalOutput) => void;

const openKey = 'dm-tool-agent-panel-open';
const widthKey = 'dm-tool-agent-panel-width';
const initialSize: TerminalSize = { columns: 80, rows: 24 };
const submitDelayMs = 150;

export const isSessionOf = (session: AgentSession, view: CurrentView): boolean =>
  session.campaignId === view.campaignId && (view.campaignId !== null || session.worldId === view.worldId);

export function readWidth(stored: string | null): number {
  const width = Number(stored ?? Number.NaN);
  return Number.isFinite(width) ? Math.min(panelLimits.max, Math.max(panelLimits.min, width)) : panelLimits.initial;
}

const withoutControlCharacters = (text: string) => text.replace(/[\s\p{Cc}]+/gu, ' ').trim();

export class AgentStore {
  readonly steering = new SteeringStore();
  private state: AgentState;
  private readonly listeners = new Set<() => void>();
  private readonly shownEnds = new Map<string, number>();
  private readonly outputListeners = new Map<string, Set<OutputListener>>();

  constructor(
    readonly api: StudioAgentsApi,
    private readonly storage: PlatformStorage,
  ) {
    this.state = {
      view: null,
      sessions: [],
      selectedId: null,
      isOpen: storage.get(openKey) === 'true',
      width: readWidth(storage.get(widthKey)),
      isStarting: false,
      failure: null,
      job: null,
      focusRequests: 0,
    };
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly snapshot = (): AgentState => this.state;

  connect(): () => void {
    const unsubscribe = this.api.onEvent((event) => this.handle(event));
    Promise.all([this.api.view(), this.api.sessions.list()])
      .then(([view, sessions]) => this.set({ view, sessions }))
      .catch((error: unknown) => console.error('The agents could not be loaded', error));
    return () => {
      unsubscribe();
      this.steering.takeOver();
      this.set({ sessions: [], selectedId: null, failure: null, job: null });
    };
  }

  onOutput(sessionId: string, listener: OutputListener): () => void {
    const listeners = this.outputListeners.get(sessionId) ?? new Set();
    this.outputListeners.set(sessionId, listeners.add(listener));
    return () => listeners.delete(listener);
  }

  shownEnd({ id, run }: AgentRun): number {
    return this.shownEnds.get(`${id}:${run}`) ?? 0;
  }

  markShown({ id, run }: AgentRun, end: number): void {
    this.shownEnds.set(`${id}:${run}`, end);
  }

  setOpen(isOpen: boolean): void {
    this.storage.set(openKey, String(isOpen));
    this.set({ isOpen });
  }

  setWidth(width: number): void {
    this.storage.set(widthKey, String(width));
    this.set({ width });
  }

  select(selectedId: string): void {
    this.set({ selectedId, failure: null });
  }

  dismissFailure(): void {
    this.set({ failure: null });
  }

  async start(context: CurrentView, locale: string, prompt?: string): Promise<void> {
    const steering = prompt === undefined || this.state.isStarting ? null : this.steering.expectSession();
    const sessionId = await this.open(() => this.api.sessions.start({ context, locale, prompt, size: initialSize }));
    steering?.started(sessionId);
  }

  async resume(id: string, locale: string): Promise<void> {
    await this.open(() => this.api.sessions.resume(id, initialSize, locale));
  }

  async ask(prompt: string, view: CurrentView, locale: string): Promise<void> {
    const { sessions, selectedId } = this.state;
    const running = sessions.filter((session) => session.isRunning && isSessionOf(session, view));
    const target = running.find(({ id }) => id === selectedId) ?? running[0];
    if (!target) {
      await this.start(view, locale, prompt);
      return;
    }
    this.setOpen(true);
    this.select(target.id);
    this.steering.grant(target.id);
    try {
      await this.send(target.id, prompt);
    } catch (error) {
      console.error('The question did not reach the agent', error);
      this.set({ failure: AgentFailure.Failed });
    }
    this.set({ focusRequests: this.state.focusRequests + 1 });
  }

  async saveSettings(settings: AgentSettings[]): Promise<void> {
    this.set({ view: await this.api.saveSettings(settings) });
  }

  async check(): Promise<void> {
    this.set({ view: await this.api.check() });
  }

  async runJob(kind: AgentJobKind, context: CurrentView, locale: string): Promise<void> {
    if (this.state.job && !this.state.job.result) {
      this.setOpen(true);
      return;
    }
    const job: AgentJobState = { kind, title: context.title, result: null };
    this.setOpen(true);
    this.set({ job, failure: null });
    const result = await this.api.jobs
      .run({ kind, context, locale })
      .catch((): AgentJobResult => ({ text: null, failure: AgentFailure.Failed }));
    if (this.state.job === job) {
      this.set({ job: { ...job, result } });
    }
  }

  async cancelJob(): Promise<void> {
    await this.api.jobs.cancel();
  }

  closeJob(): void {
    this.set({ job: null });
  }

  private async send(id: string, prompt: string): Promise<void> {
    await this.api.sessions.write(id, withoutControlCharacters(prompt));
    // A terminal program takes text and Enter that arrive together as pasted text and does not send it
    await new Promise((resolve) => setTimeout(resolve, submitDelayMs));
    await this.api.sessions.write(id, '\r');
  }

  private async open(start: () => Promise<StartSessionResult>): Promise<string | null> {
    if (this.state.isStarting) {
      return null;
    }
    this.setOpen(true);
    this.set({ isStarting: true, failure: null });
    const { session, failure } = await start().catch((): StartSessionResult => ({
      session: null,
      failure: AgentFailure.Failed,
    }));
    const others = this.state.sessions.filter(({ id }) => id !== session?.id);
    const isKnown = others.length < this.state.sessions.length;
    this.set({
      isStarting: false,
      failure,
      ...(session ? { selectedId: session.id } : {}),
      ...(session && !isKnown ? { sessions: [session, ...others] } : {}),
    });
    return session?.id ?? null;
  }

  private handle(event: AgentEvent): void {
    switch (event.type) {
      case 'agents':
        this.set({ view: event.view });
        break;
      case 'sessions':
        this.set({ sessions: event.sessions });
        break;
      case 'output':
        this.outputListeners.get(event.sessionId)?.forEach((listener) => listener(event.output));
        break;
    }
  }

  private set(change: Partial<AgentState>): void {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }
}
