import { type StudioUpdatesApi, type UpdateChannel, UpdateState, type UpdateView } from '../../../preload/update-api';

export const UpdateRefusal = {
  UnsavedInput: 'unsaved-input' as UpdateRefusal,
  AgentBusy: 'agent-busy' as UpdateRefusal,
  SavePending: 'save-pending' as UpdateRefusal,
  Failed: 'failed' as UpdateRefusal,
};
export type UpdateRefusal = 'unsaved-input' | 'agent-busy' | 'save-pending' | 'failed';

export type UpdateStoreState = { view: UpdateView | null; isInstalling: boolean };

export class UpdateStore {
  private state: UpdateStoreState = { view: null, isInstalling: false };
  private readonly listeners = new Set<() => void>();

  constructor(private readonly api: StudioUpdatesApi) {}

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly snapshot = (): UpdateStoreState => this.state;

  connect(): () => void {
    const unsubscribe = this.api.onChange((view) => this.show(view));
    this.api
      .view()
      .then((view) => this.show(view))
      .catch((error: unknown) => console.error('The state of the updates could not be loaded', error));
    return unsubscribe;
  }

  async check(): Promise<void> {
    this.show(await this.api.check());
  }

  async download(): Promise<void> {
    this.show(await this.api.download());
  }

  async setAutomatic(isAutomatic: boolean): Promise<void> {
    this.show(await this.api.setAutomatic(isAutomatic));
  }

  async setChannel(channel: UpdateChannel): Promise<void> {
    this.show(await this.api.setChannel(channel));
  }

  async install(hasUnsavedInput: () => boolean): Promise<UpdateRefusal | null> {
    if (hasUnsavedInput()) {
      return UpdateRefusal.UnsavedInput;
    }
    this.set({ isInstalling: true });
    const refusal = await this.prepareAndInstall(hasUnsavedInput);
    if (refusal) {
      this.set({ isInstalling: false });
    }
    return refusal;
  }

  private async prepareAndInstall(hasUnsavedInput: () => boolean): Promise<UpdateRefusal | null> {
    try {
      const blocker = await this.api.prepareInstall();
      if (blocker) {
        return blocker;
      }
      return hasUnsavedInput() ? UpdateRefusal.UnsavedInput : await this.api.install();
    } catch (error) {
      console.error('The update could not be installed', error);
      return UpdateRefusal.Failed;
    }
  }

  private show(view: UpdateView): void {
    const isInstalling = this.state.isInstalling && view.status.state === UpdateState.Ready;
    this.set({ view, isInstalling });
  }

  private set(change: Partial<UpdateStoreState>): void {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }
}
