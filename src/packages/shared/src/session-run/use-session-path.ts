import { useCallback, useMemo } from 'react';
import { graphql, useFragment, useRelayEnvironment } from 'react-relay';

import { useQueuedValue } from '../relay/use-queued-value';
import type { useSessionPath_session$key } from './__generated__/useSessionPath_session.graphql';
import { loadSessionPath, startOf, stepInputsOf, stepsOf } from './load-session-path';
import type { PathStep, SceneRef } from './session-path';
import { useChangeSessionPathMutation } from './use-change-session-path-mutation';

export type SessionPath = {
  start: SceneRef | null;
  path: readonly PathStep[];
  change: (update: (current: readonly PathStep[]) => readonly PathStep[]) => void;
};

export function useSessionPath(sessionRef: useSessionPath_session$key): SessionPath {
  const environment = useRelayEnvironment();
  const { execute } = useChangeSessionPathMutation();
  const { id, plan, run } = useFragment(
    graphql`
      fragment useSessionPath_session on Session {
        id
        plan {
          startScene {
            articleId
            name
          }
        }
        run {
          path {
            stepId
            sceneId
            sceneName
            isSceneAvailable
            note
          }
        }
      }
    `,
    sessionRef,
  );
  const saved = useMemo(() => stepsOf(run), [run]);
  const save = useCallback(
    (steps: readonly PathStep[]) => execute({ input: { id, steps: stepInputsOf(steps) } }),
    [execute, id],
  );
  const load = useCallback(async () => (await loadSessionPath(environment, id)).path, [environment, id]);
  const { value: path, change } = useQueuedValue(saved, save, load);
  const start = useMemo(() => startOf(plan), [plan]);

  return { start, path, change };
}
