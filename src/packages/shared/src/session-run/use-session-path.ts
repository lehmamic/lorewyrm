import { useCallback, useMemo } from 'react';
import { fetchQuery, graphql, useFragment, useRelayEnvironment } from 'react-relay';

import { useQueuedValue } from '../relay/use-queued-value';
import type { useSessionPath_session$key } from './__generated__/useSessionPath_session.graphql';
import type { useSessionPathQuery } from './__generated__/useSessionPathQuery.graphql';
import type { PathStep, SceneRef } from './session-path';
import { useChangeSessionPathMutation } from './use-change-session-path-mutation';

const query = graphql`
  query useSessionPathQuery($id: ID!) {
    node(id: $id) {
      ... on Session {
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
    }
  }
`;

type SavedRun = {
  readonly path: readonly {
    readonly stepId: string;
    readonly sceneId?: string | null;
    readonly sceneName?: string | null;
    readonly isSceneAvailable: boolean;
    readonly note?: string | null;
  }[];
};

const stepsOf = (run: SavedRun | null | undefined): readonly PathStep[] =>
  run?.path.map(({ stepId, sceneId, sceneName, isSceneAvailable, note }) => ({
    id: stepId,
    scene: sceneId ? { id: sceneId, name: sceneName ?? '', isAvailable: isSceneAvailable } : null,
    note: note ?? null,
  })) ?? [];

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
    (steps: readonly PathStep[]) =>
      execute({
        input: { id, steps: steps.map(({ id: stepId, scene, note }) => ({ id: stepId, sceneId: scene?.id, note })) },
      }),
    [execute, id],
  );
  const load = useCallback(
    async () => stepsOf((await fetchQuery<useSessionPathQuery>(environment, query, { id }).toPromise())?.node?.run),
    [environment, id],
  );
  const { value: path, change } = useQueuedValue(saved, save, load);
  const startScene = plan?.startScene;
  const start = useMemo(() => (startScene ? { id: startScene.articleId, name: startScene.name } : null), [startScene]);

  return { start, path, change };
}
