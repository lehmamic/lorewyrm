import { useEffect, useState } from 'react';

import type { PluginProblem, PreviewEventsPath, PreviewProblemsPath, PreviewState, PreviewStatePath } from './protocol';

const statePath: PreviewStatePath = '/state';
const eventsPath: PreviewEventsPath = '/events';
const problemsPath: PreviewProblemsPath = '/problems';

export type CommandConnection = { state: PreviewState | null; isConnected: boolean };

// Why: the same build must stay the same object, or the sheet is calculated again and again.
function keepLoaded(previous: PreviewState | null, next: PreviewState): PreviewState {
  return previous?.loaded && previous.loaded.revision === next.loaded?.revision
    ? { ...next, loaded: previous.loaded }
    : next;
}

export function useCommandConnection(onBeforeNewBuild: () => void): CommandConnection {
  const [state, setState] = useState<PreviewState | null>(null);
  const [isConnected, setIsConnected] = useState(true);

  useEffect(() => {
    let isActive = true;
    let latest = 0;
    let revision: number | undefined;

    const read = async () => {
      const request = ++latest;
      const isLatest = () => isActive && request === latest;
      try {
        const response = await fetch(statePath);
        if (!response.ok) {
          throw new Error(`${statePath} answered ${response.status}`);
        }
        const next = (await response.json()) as PreviewState;
        if (isLatest()) {
          if (next.loaded && next.loaded.revision !== revision) {
            revision = next.loaded.revision;
            onBeforeNewBuild();
          }
          setState((previous) => keepLoaded(previous, next));
          setIsConnected(true);
        }
      } catch {
        if (isLatest()) {
          setIsConnected(false);
        }
      }
    };

    const events = new EventSource(eventsPath);
    events.onopen = () => setIsConnected(true);
    events.onmessage = () => void read();
    events.onerror = () => setIsConnected(false);

    return () => {
      isActive = false;
      events.close();
    };
  }, [onBeforeNewBuild]);

  return { state, isConnected };
}

export function sendProblem(problem: PluginProblem) {
  fetch(problemsPath, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(problem),
  }).catch((error: unknown) => console.error('Failed to send a problem to the command', error));
}
