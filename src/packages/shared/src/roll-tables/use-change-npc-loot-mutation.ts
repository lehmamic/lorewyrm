import { graphql } from 'react-relay';

import { usePromiseMutation } from '../relay/use-promise-mutation';
import type { useChangeNpcLootMutation as Mutation } from './__generated__/useChangeNpcLootMutation.graphql';

const mutation = graphql`
  mutation useChangeNpcLootMutation($input: ChangeNpcLootInput!) {
    changeNpcLoot(input: $input) {
      article {
        id
        npc {
          loot {
            entryId
            text
            count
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

const errorsOf = (response: Mutation['response']) => response.changeNpcLoot.errors;

export function useChangeNpcLootMutation() {
  return usePromiseMutation<Mutation>(mutation, errorsOf);
}
