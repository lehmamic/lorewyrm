import { activateMessage } from '../../service-worker/messages';

export type AppUpdatesState = { isSupported: boolean; isReady: boolean; isReloading: boolean };

const checkGap = 15 * 60 * 1000;
const checkEvery = 60 * 60 * 1000;
const takeOverLimit = 3000;
const takeOverAtStartLimit = 1000;
const installLimit = 30_000;

const loaded = (target: Window) =>
  new Promise<void>((resolve) => {
    if (target.document.readyState === 'complete') {
      resolve();
    } else {
      target.addEventListener('load', () => resolve(), { once: true });
    }
  });

function installed(target: Window, worker: ServiceWorker | null): Promise<void> {
  if (!worker || worker.state !== 'installing') {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const timer = target.setTimeout(() => reject(new Error('The new version takes too long')), installLimit);
    worker.addEventListener('statechange', () => {
      if (worker.state !== 'installing') {
        target.clearTimeout(timer);
        resolve();
      }
    });
  });
}

export class AppUpdates {
  private state: AppUpdatesState;
  private registration: ServiceWorkerRegistration | undefined;
  private checkedAt: number | undefined;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly target: Window,
    isOn: boolean,
  ) {
    this.state = { isSupported: isOn && 'serviceWorker' in target.navigator, isReady: false, isReloading: false };
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly snapshot = (): AppUpdatesState => this.state;

  async start(): Promise<void> {
    if (!this.state.isSupported) {
      return;
    }
    const container = this.target.navigator.serviceWorker;
    try {
      const existing = await container.getRegistration();
      if (existing?.waiting) {
        // Nobody has written anything in this fresh page, and a version that crashes at start gets replaced
        if (await this.takeOver(existing.waiting, takeOverAtStartLimit)) {
          this.target.location.reload();
          return;
        }
        // Without its takeover a reload would find it waiting again, and so on forever
        this.set({ isReady: true });
      }
      await loaded(this.target);
      this.follow(await container.register('/sw.js', { updateViaCache: 'none' }));
    } catch {
      // A private window can refuse the worker, and the app works without it
    }
  }

  check(): void {
    const now = this.target.performance.now();
    if (!this.registration || (this.checkedAt !== undefined && now - this.checkedAt < checkGap)) {
      return;
    }
    this.checkedAt = now;
    this.registration.update().catch(() => {
      this.checkedAt = undefined;
    });
  }

  // Only this page asks for a new worker to take over, so only this reloads it
  reload(): void {
    this.set({ isReloading: true });
    const waiting = this.registration?.waiting;
    void (waiting ? this.takeOver(waiting, takeOverLimit) : Promise.resolve()).then(() => {
      this.target.location.reload();
      // The browser asks when input is unsaved, and the person can stay
      this.set({ isReloading: false });
    });
  }

  // A plain reload would show the cached old version again
  async reloadToNewest(): Promise<void> {
    try {
      if (this.state.isSupported) {
        this.registration ??= await this.target.navigator.serviceWorker.getRegistration();
        await this.registration?.update();
        await installed(this.target, this.registration?.installing ?? null);
      }
      this.reload();
    } catch {
      this.target.location.reload();
    }
  }

  private takeOver(waiting: ServiceWorker, limit: number): Promise<boolean> {
    return new Promise((resolve) => {
      this.target.navigator.serviceWorker.addEventListener('controllerchange', () => resolve(true), { once: true });
      this.target.setTimeout(() => resolve(false), limit);
      waiting.postMessage(activateMessage);
    });
  }

  private follow(registration: ServiceWorkerRegistration): void {
    this.registration = registration;
    this.checkedAt = this.target.performance.now();
    const followWorker = (worker: ServiceWorker | null) => {
      // Sticky: another tab can activate the new worker while this page still runs the old version
      const settle = () => {
        if (worker?.state === 'installed' && registration.active) {
          this.set({ isReady: true });
        }
      };
      worker?.addEventListener('statechange', settle);
      settle();
    };
    followWorker(registration.waiting);
    followWorker(registration.installing);
    registration.addEventListener('updatefound', () => followWorker(registration.installing));

    const check = () => this.check();
    this.target.document.addEventListener('visibilitychange', () => {
      if (this.target.document.visibilityState === 'visible') {
        check();
      }
    });
    this.target.addEventListener('online', check);
    this.target.setInterval(check, checkEvery);
  }

  private set(change: Partial<AppUpdatesState>): void {
    this.state = { ...this.state, ...change };
    this.listeners.forEach((listener) => listener());
  }
}
