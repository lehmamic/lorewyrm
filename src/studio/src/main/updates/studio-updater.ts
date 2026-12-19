import { Clock, Instant } from '@js-joda/core';

import {
  UpdateBlocker,
  UpdateChannel,
  UpdateError,
  UpdateState,
  type UpdateStatus,
  type UpdateView,
} from '../../preload/update-api';
import type { UpdateEngine } from './update-engine';
import type { UpdateSettings, UpdateSettingsStore } from './update-settings-store';

export const firstCheckDelayMs = 10_000;
export const checkIntervalMs = 4 * 60 * 60_000;

export type Schedule = (run: () => void, delayMs: number) => () => void;

export type StudioUpdaterOptions = {
  engine: UpdateEngine | null;
  version: string;
  store: Pick<UpdateSettingsStore, 'load' | 'current' | 'change'>;
  onChange: (view: UpdateView) => void;
  blocker: () => UpdateBlocker | null;
  isSaving: () => boolean;
  finishPendingWork: () => Promise<boolean>;
  prepareQuit: () => Promise<void>;
  cancelQuit: () => void;
  schedule?: Schedule;
  clock?: Clock;
};

const scheduleTimeout: Schedule = (run, delayMs) => {
  const timer = setTimeout(run, delayMs);
  timer.unref();
  return () => clearTimeout(timer);
};

export class StudioUpdater {
  private status: UpdateStatus = { state: UpdateState.Idle };
  private cancelTimer: (() => void) | null = null;
  private checking: Promise<void> | null = null;
  private isInstalling = false;
  private ready: Promise<void> | null = null;

  constructor(private readonly options: StudioUpdaterOptions) {
    options.engine?.onError((error) => this.failInstall(error));
  }

  start(): Promise<void> {
    this.ready ??= this.load();
    return this.ready;
  }

  view(): UpdateView {
    const { version, engine, store } = this.options;
    return { version, isAvailable: engine !== null, ...store.current(), status: this.status };
  }

  async check(): Promise<UpdateView> {
    const { engine } = this.options;
    if (engine && !this.hasDownload) {
      this.checking ??= this.runCheck(engine).finally(() => {
        this.checking = null;
      });
      await this.checking;
    }
    return this.view();
  }

  async download(): Promise<UpdateView> {
    await this.checking;
    const { engine } = this.options;
    const { state, version } = this.status;
    if (engine && state === UpdateState.Available && version) {
      await this.runDownload(engine, version);
    }
    return this.view();
  }

  async prepareInstall(): Promise<UpdateBlocker | null> {
    this.requireReady();
    const { blocker, finishPendingWork } = this.options;
    return blocker() ?? ((await finishPendingWork()) ? null : UpdateBlocker.SavePending);
  }

  async install(): Promise<UpdateBlocker | null> {
    const engine = this.requireReady();
    const { blocker, isSaving, prepareQuit } = this.options;
    const reason = blocker() ?? (isSaving() ? UpdateBlocker.SavePending : null);
    if (reason || this.isInstalling) {
      return reason;
    }
    this.isInstalling = true;
    try {
      if (engine.quitsApp) {
        await prepareQuit();
      }
      engine.install();
      this.isInstalling = engine.quitsApp;
    } catch (error) {
      this.failInstall(error);
    }
    return null;
  }

  async setAutomatic(isAutomatic: boolean): Promise<UpdateView> {
    await this.options.store.change({ isAutomatic });
    this.plan(firstCheckDelayMs);
    this.emit();
    return this.view();
  }

  async setChannel(channel: UpdateChannel): Promise<UpdateView> {
    await this.options.store.change({ channel });
    this.emit();
    await this.checking;
    this.configure();
    return this.check();
  }

  private requireReady(): UpdateEngine {
    const { engine } = this.options;
    if (!engine || this.status.state !== UpdateState.Ready) {
      throw new Error('No update is ready.');
    }
    return engine;
  }

  private get hasDownload(): boolean {
    return this.status.state === UpdateState.Downloading || this.status.state === UpdateState.Ready;
  }

  private async load(): Promise<void> {
    await this.options.store
      .load()
      .catch((error: unknown) => console.error('The update settings could not be saved', error));
    this.configure();
    this.plan(firstCheckDelayMs);
  }

  private configure(): void {
    const { engine, store } = this.options;
    engine?.configure({ allowsTestVersions: store.current().channel === UpdateChannel.Test });
  }

  private plan(delayMs: number): void {
    const { engine, store, schedule = scheduleTimeout } = this.options;
    this.cancelTimer?.();
    this.cancelTimer = null;
    if (engine && store.current().isAutomatic) {
      this.cancelTimer = schedule(() => {
        this.plan(checkIntervalMs);
        void this.check();
      }, delayMs);
    }
  }

  private async runCheck(engine: UpdateEngine): Promise<void> {
    const { store, clock = Clock.systemUTC() } = this.options;
    const { channel } = store.current();
    this.set({ state: UpdateState.Checking });
    try {
      const version = await engine.check();
      await this.remember({ lastCheck: Instant.now(clock).toString() });
      if (store.current().channel !== channel) {
        this.set({ state: UpdateState.Idle });
      } else if (!version) {
        this.set({ state: UpdateState.None });
      } else if (store.current().isAutomatic) {
        void this.runDownload(engine, version);
      } else {
        this.set({ state: UpdateState.Available, version });
      }
    } catch (error) {
      console.error('The check for updates failed', error);
      this.set({ state: UpdateState.Error, error: UpdateError.CheckFailed });
    }
  }

  private async runDownload(engine: UpdateEngine, version: string): Promise<void> {
    this.set({ state: UpdateState.Downloading, version, percent: 0 });
    try {
      await engine.download((percent) => this.showProgress(version, Math.round(percent)));
      this.set({ state: UpdateState.Ready, version });
    } catch (error) {
      console.error('The download of the update failed', error);
      this.set({ state: UpdateState.Error, error: UpdateError.DownloadFailed });
    }
  }

  private showProgress(version: string, percent: number): void {
    if (this.status.state === UpdateState.Downloading && this.status.percent !== percent) {
      this.set({ state: UpdateState.Downloading, version, percent });
    }
  }

  private async remember(changes: Partial<UpdateSettings>): Promise<void> {
    await this.options.store
      .change(changes)
      .catch((error: unknown) => console.error('The update settings could not be saved', error));
  }

  // Errors of a check or a download also reject their promise, so only an error after the download counts here
  private failInstall(error: unknown): void {
    if (this.status.state !== UpdateState.Ready) {
      return;
    }
    console.error('The update could not be installed', error);
    if (this.isInstalling) {
      this.isInstalling = false;
      this.options.cancelQuit();
    }
    this.set({ state: UpdateState.Error, error: UpdateError.InstallFailed });
  }

  private set(status: UpdateStatus): void {
    this.status = status;
    this.emit();
  }

  private emit(): void {
    this.options.onChange(this.view());
  }
}
