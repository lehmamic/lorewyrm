import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useSetNpcStatblockMutation as Mutation } from './__generated__/useSetNpcStatblockMutation.graphql';

const mutation = graphql`
  mutation useSetNpcStatblockMutation($id: ID!, $statblock: NpcStatblockInput) {
    setNpcStatblock(input: { id: $id, statblock: $statblock }) {
      article {
        id
        npc {
          statblock {
            entryId
            statblockId
            characterId
            choices {
              choice
              options
            }
            character {
              id
              name
              status
            }
          }
          vitals {
            maximumHitPoints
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

const errorsOf = (response: Mutation['response']) => response.setNpcStatblock.errors;

export function useSetNpcStatblockMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
