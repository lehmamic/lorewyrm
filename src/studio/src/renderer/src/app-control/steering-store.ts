const actionLinger = 2_500;

const modifierKeys = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Fn']);

export const takenOverMessage = 'The person took over. Do not retry, wait for their next message.';

export type SteeringState = { sessionId: string | null; action: string | null };

export type InputEvent = Pick<Event, 'isTrusted' | 'type' | 'target'> &
  Partial<Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'shiftKey' | 'altKey'>>;

export type SteeringStart = { started: (sessionId: string | null) => void };

const isHumanInput = ({ isTrusted, key }: InputEvent) => isTrusted && !modifierKeys.has(key ?? '');

const interruptsAgent = ({ key, ctrlKey }: InputEvent) => key === 'Escape' || (ctrlKey === true && key === 'c');

const sendsMessage = ({ key, shiftKey, altKey }: InputEvent) => key === 'Enter' && !shiftKey && !altKey;

export class SteeringStore {
  private state: SteeringState = { sessionId: null, action: null };
  private readonly listeners = new Set<() => void>();
  private turn = 0;
  private queue: Promise<unknown> = Promise.resolve();
  private timer: ReturnType<typeof setTimeout> | undefined;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly snapshot = (): SteeringState => this.state;

  grant(sessionId: string): void {
    if (this.state.sessionId !== sessionId) {
      this.handOver(sessionId);
    }
  }

  expectSession(): SteeringStart {
    this.takeOver();
    const { turn } = this;
    return {
      started: (sessionId) => {
        if (sessionId && turn === this.turn) {
          this.grant(sessionId);
        }
      },
    };
  }

  takeOver(): void {
    this.handOver(null);
  }

  inputInTerminal(sessionId: string, event: InputEvent): void {
    if (!event.isTrusted) {
      return;
    }
    if (sendsMessage(event)) {
      this.grant(sessionId);
    } else if (interruptsAgent(event) && this.state.sessionId === sessionId) {
      this.takeOver();
    }
  }

  watch(target: EventTarget, isAgentPanel: (element: Element) => boolean): () => void {
    const onInput = (event: InputEvent) => this.inputInApp(event, isAgentPanel);
    const types = ['pointerdown', 'keydown'];
    types.forEach((type) => target.addEventListener(type, onInput, { capture: true }));
    return () => types.forEach((type) => target.removeEventListener(type, onInput, { capture: true }));
  }

  inputInApp(event: InputEvent, isAgentPanel: (element: Element) => boolean): void {
    const isInPanel = event.target instanceof Element && isAgentPanel(event.target);
    if (isHumanInput(event) && !isInPanel) {
      this.takeOver();
    }
  }

  run<T>(sessionId: string, title: string, task: () => Promise<T>): Promise<T> {
    const { turn } = this;
    const ensureSteering = () => {
      if (turn !== this.turn || this.state.sessionId !== sessionId) {
        throw new Error(takenOverMessage);
      }
    };
    const result = this.queue.then(async () => {
      ensureSteering();
      this.show(title);
      try {
        return await task();
      } finally {
        this.hideSoon(title);
      }
    });
    this.queue = result.catch(() => undefined);
    return result;
  }

  private handOver(sessionId: string | null): void {
    this.turn += 1;
    clearTimeout(this.timer);
    this.set({ sessionId, action: null });
  }

  private show(action: string): void {
    clearTimeout(this.timer);
    this.set({ ...this.state, action });
  }

  private hideSoon(action: string): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      if (this.state.action === action) {
        this.set({ ...this.state, action: null });
      }
    }, actionLinger);
  }

  private set(next: SteeringState): void {
    if (next.sessionId !== this.state.sessionId || next.action !== this.state.action) {
      this.state = next;
      this.listeners.forEach((listener) => listener());
    }
  }
}
