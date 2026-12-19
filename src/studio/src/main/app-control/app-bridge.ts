import { randomUUID } from 'node:crypto';

import type { AppControlAction, AppControlRequest } from '../../preload/app-control-api';
import { objectOf, textOf } from '../agents/json-fields';

const answerTimeoutMs = 15_000;
const maximumAnswerLength = 1_000_000;

type Pending = { resolve: (result: unknown) => void; reject: (error: Error) => void };

export class AppBridge {
  private readonly pending = new Map<string, Pending>();

  constructor(
    private readonly send: (request: AppControlRequest) => boolean,
    private readonly timeoutMs = answerTimeoutMs,
  ) {}

  request(sessionId: string, action: AppControlAction): Promise<unknown> {
    const id = randomUUID();
    return new Promise<unknown>((resolve, reject) => {
      const timer = setTimeout(
        () =>
          this.pending
            .get(id)
            ?.reject(new Error('The app did not answer in time. Look at current_view before a retry.')),
        this.timeoutMs,
      );
      const settle = () => {
        clearTimeout(timer);
        this.pending.delete(id);
      };
      this.pending.set(id, {
        resolve: (result) => {
          settle();
          resolve(result);
        },
        reject: (error) => {
          settle();
          reject(error);
        },
      });
      if (!this.send({ id, sessionId, action })) {
        this.pending.get(id)?.reject(new Error('The window of the app is closed.'));
      }
    });
  }

  answer(value: unknown): void {
    const answer = objectOf(value);
    const pending = this.pending.get(textOf(answer.id));
    if (!pending) {
      return;
    }
    if (answer.error !== null) {
      pending.reject(new Error(textOf(answer.error) || 'The app could not do this.'));
    } else if ((JSON.stringify(answer.result) ?? '').length > maximumAnswerLength) {
      pending.reject(new Error('The answer of the app is too large.'));
    } else {
      pending.resolve(answer.result);
    }
  }

  windowClosed(): void {
    for (const { reject } of [...this.pending.values()]) {
      reject(new Error('The window of the app is closed.'));
    }
  }
}
