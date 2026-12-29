export const InstallState = {
  Installed: 'installed' as InstallState,
  Promptable: 'promptable' as InstallState,
  ByHand: 'by-hand' as InstallState,
};
export type InstallState = 'installed' | 'promptable' | 'by-hand';

type InstallPromptEvent = Event & { prompt: () => Promise<unknown> };

export class AppInstallation {
  private state: InstallState = InstallState.ByHand;
  private offer: InstallPromptEvent | undefined;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly target: Window) {}

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly snapshot = (): InstallState => this.state;

  start(): void {
    const isOwnWindow =
      this.target.matchMedia('(display-mode: standalone)').matches ||
      (this.target.navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (isOwnWindow) {
      this.set(InstallState.Installed);
    }
    this.target.addEventListener('beforeinstallprompt', (event) => {
      event.preventDefault();
      this.offer = event as InstallPromptEvent;
      this.set(InstallState.Promptable);
    });
    this.target.addEventListener('appinstalled', () => {
      this.offer = undefined;
      this.set(InstallState.Installed);
    });
  }

  // The browser allows each offer once
  async prompt(): Promise<void> {
    const offer = this.offer;
    if (!offer) {
      return;
    }
    this.offer = undefined;
    this.set(InstallState.ByHand);
    await offer.prompt();
  }

  private set(state: InstallState): void {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }
}
