// Queued saves follow each other with a short gap, because the next one starts in the window
const quietMs = 100;

const wait = (delayMs: number) => new Promise<void>((resolve) => setTimeout(resolve, delayMs));

export class PendingCalls {
  private readonly calls = new Set<Promise<unknown>>();

  track<T>(call: Promise<T>): Promise<T> {
    this.calls.add(call);
    const remove = () => void this.calls.delete(call);
    call.then(remove, remove);
    return call;
  }

  get isRunning(): boolean {
    return this.calls.size > 0;
  }

  async settled(timeoutMs: number): Promise<boolean> {
    let isTooLate = false;
    const untilQuiet = async () => {
      do {
        await Promise.allSettled(this.calls);
        await wait(quietMs);
      } while (this.calls.size > 0 && !isTooLate);
      return true;
    };
    const hasFinished = await Promise.race([untilQuiet(), wait(timeoutMs).then(() => false)]);
    isTooLate = true;
    return hasFinished;
  }
}
