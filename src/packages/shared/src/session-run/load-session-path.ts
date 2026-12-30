import { fetchQuery, graphql } from 'react-relay';
import type { Environment } from 'relay-runtime';

import type { loadSessionPathQuery } from './__generated__/loadSessionPathQuery.graphql';
import type { PathStep, SceneRef } from './session-path';

const query = graphql`
  query loadSessionPathQuery($id: ID!) {
    node(id: $id) {
      ... on Session {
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

type SavedPlan = { readonly startScene?: { readonly articleId: string; readonly name: string } | null };

export const stepsOf = (run: SavedRun | null | undefined): readonly PathStep[] =>
  run?.path.map(({ stepId, sceneId, sceneName, isSceneAvailable, note }) => ({
    id: stepId,
    scene: sceneId ? { id: sceneId, name: sceneName ?? '', isAvailable: isSceneAvailable } : null,
    note: note ?? null,
  })) ?? [];

export const startOf = (plan: SavedPlan | null | undefined): SceneRef | null =>
  plan?.startScene ? { id: plan.startScene.articleId, name: plan.startScene.name } : null;

export const stepInputsOf = (path: readonly PathStep[]) =>
  path.map(({ id, scene, note }) => ({ id, sceneId: scene?.id, note }));

export async function loadSessionPath(environment: Environment, id: string) {
  const session = (await fetchQuery<loadSessionPathQuery>(environment, query, { id }).toPromise())?.node;

  return { start: startOf(session?.plan), path: stepsOf(session?.run) };
}
