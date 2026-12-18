import type { CharacterDraft } from '@dm-tool/system-api';

import type { CharacterFixture, FixtureApiOptions } from './api-fixtures';

type Input = { id: string; campaignId?: string; workflowId?: string; stepId?: string; state?: string; name?: string };
type MutationCall = { name: string; input: Input };

export function createCharacterMutations(characters: CharacterFixture[], newState: CharacterDraft) {
  const calls: MutationCall[] = [];
  const fail = new Map<string, string>();

  const update = (id: string, change: (character: CharacterFixture) => CharacterFixture) => {
    const index = characters.findIndex((character) => character.id === id);
    characters[index] = change(characters[index]!);
    return characters[index];
  };

  const onMutation: FixtureApiOptions['onMutation'] = (operation, variables) => {
    const name = operation.replace(/^use|Mutation$/g, '');
    const field = name[0]!.toLowerCase() + name.slice(1);
    const input = (variables.input ?? variables) as Input;
    calls.push({ name: field, input });
    const message = fail.get(field);
    if (message) {
      return {
        [field]: { character: null, errors: [{ __typename: 'DomainError', __isError: 'DomainError', message }] },
      };
    }

    const draftOf = (workflowId: string, stepId: string, state: string) => ({
      __typename: 'WorkflowDraft',
      workflowId,
      stepId,
      state,
    });
    switch (field) {
      case 'startCharacter': {
        const character = {
          __typename: 'Character',
          id: `character-${characters.length + 1}`,
          campaignId: input.campaignId!,
          ruleSystemId: newState.systemId,
          name: null,
          status: 'DRAFT',
          state: null,
          draft: draftOf(input.workflowId!, 'class', JSON.stringify(newState)),
          viewerCanEdit: true,
        } as CharacterFixture;
        characters.push(character);
        return { startCharacter: { character, errors: null } };
      }
      case 'saveCharacterDraft':
        return {
          [field]: {
            character: update(input.id, (character) => ({
              ...character,
              name: input.name ?? null,
              draft: draftOf(character.draft!.workflowId, input.stepId!, input.state!),
            })),
            errors: null,
          },
        };
      case 'startCharacterWorkflow':
        return {
          [field]: {
            character: update(input.id, (character) => ({
              ...character,
              draft: draftOf(input.workflowId!, 'length', character.state!),
            })),
            errors: null,
          },
        };
      case 'completeCharacterWorkflow':
        return {
          [field]: {
            character: update(input.id, (character) => ({
              ...character,
              status: 'READY',
              state: character.draft!.state,
              draft: null,
            })),
            errors: null,
          },
        };
      case 'deleteCharacter':
        return { deleteCharacter: { id: input.id, errors: null } };
      default:
        return { [field]: { character: { __typename: 'Character', id: input.id }, errors: null } };
    }
  };

  return { onMutation, calls, fail };
}
