import { useCallback, useMemo } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';

import type { MutationQueue } from '../relay/use-mutation-queue';
import { usePromiseMutation } from '../relay/use-promise-mutation';
import { useQueuedValues } from '../relay/use-queued-values';
import type { useNpcVitalsMutation as Mutation } from './__generated__/useNpcVitalsMutation.graphql';
import type { useNpcVitalsQuery } from './__generated__/useNpcVitalsQuery.graphql';
import { noVitals, type NpcVitalsValue, vitalsOf } from './npc-vitals-values';

const mutation = graphql`
  mutation useNpcVitalsMutation($input: ChangeNpcVitalsInput!) {
    changeNpcVitals(input: $input) {
      article {
        id
        npc {
          vitals {
            maximumHitPoints
            damage
            temporaryHitPoints
            conditions {
              entryId
              level
            }
          }
        }
      }
      errors {
        ... on Error {
          message
        }
      }
    }
  }
`;

const query = graphql`
  query useNpcVitalsQuery($id: ID!) {
    node(id: $id) {
      ... on Article {
        npc {
          vitals {
            maximumHitPoints
            damage
            temporaryHitPoints
            conditions {
              entryId
              level
            }
          }
        }
      }
    }
  }
`;

const errorsOf = (response: Mutation['response']) => response.changeNpcVitals.errors;

export type NpcVitalsStore = {
  valueOf: (npcId: string) => NpcVitalsValue | undefined;
  pendingOf: (npcId: string) => NpcVitalsValue | undefined;
  change: (npcId: string, update: (current: NpcVitalsValue) => NpcVitalsValue) => void;
};

export function useNpcVitalsStore(saved: ReadonlyMap<string, NpcVitalsValue>, queue?: MutationQueue): NpcVitalsStore {
  const environment = useRelayEnvironment();
  const { execute } = usePromiseMutation<Mutation>(mutation, errorsOf);
  const save = useCallback(
    (id: string, vitals: NpcVitalsValue) => execute({ input: { id, ...vitalsOf(vitals) } }),
    [execute],
  );
  const load = useCallback(
    async (id: string) => {
      const data = await fetchQuery<useNpcVitalsQuery>(environment, query, { id }).toPromise();
      const vitals = data?.node?.npc?.vitals;
      return vitals ? vitalsOf(vitals) : noVitals;
    },
    [environment],
  );
  // The fight and another window change the same values, so every change starts from what is saved
  const { values, change, pending } = useQueuedValues(saved, save, load, { loadsBeforeChange: true, queue });
  const valueOf = useCallback((id: string) => values.get(id), [values]);

  return useMemo(() => ({ valueOf, pendingOf: pending, change }), [change, pending, valueOf]);
}
