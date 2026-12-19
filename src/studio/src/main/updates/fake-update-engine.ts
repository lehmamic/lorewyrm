import type { UpdateEngine } from './update-engine';

export function createFakeUpdateEngine(answer: string): UpdateEngine {
  return {
    quitsApp: false,
    configure: () => undefined,
    check: () => {
      if (answer === 'error') {
        return Promise.reject(new Error('The fake update server does not answer.'));
      }
      return Promise.resolve(answer === 'none' ? null : answer);
    },
    download: (onProgress) => {
      onProgress(100);
      return Promise.resolve();
    },
    install: () => undefined,
    onError: () => undefined,
  };
}
