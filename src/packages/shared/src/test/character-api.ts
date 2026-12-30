import type { CharacterDraft, CharacterPlay, ChoiceSelection } from '@lorewyrm/plugin-api';

import { mergePatch, type PlayPatch } from '../character-sheet/merge-patch';
import { characterForWorkflow } from '../workflows/local/character-state';
import {
  assignmentFixture,
  characterCampaignFixture,
  type CharacterFixture,
  characterFixture,
  characterImagesFixture,
  type FixtureApiOptions,
  ownerFixture,
} from './api-fixtures';

type Input = {
  id: string;
  status?: string;
  ownerId?: string | null;
  ruleSystemId?: string;
  campaignId?: string;
  workflowId?: string;
  stepId?: string;
  state?: string;
  level?: number;
  name?: string;
  patch?: string;
  changes?: { key: string; selection: string | null }[];
  aliases?: string[];
  images?: { avatarImageId: string | null; coverImageId: string | null };
};
type MutationCall = { name: string; input: Input };

export function createCharacterMutations(
  characters: CharacterFixture[],
  newState: CharacterDraft,
  newPlugin: Record<string, unknown> | null = null,
  ownCharacters: CharacterFixture[] = [],
) {
  const calls: MutationCall[] = [];
  const fail = new Map<string, string>();
  const closes = new Set<string>();

  const update = (id: string, change: (character: CharacterFixture) => CharacterFixture) => {
    const list = [characters, ownCharacters].find((candidates) => candidates.some((character) => character.id === id))!;
    const index = list.findIndex((character) => character.id === id);
    list[index] = change(list[index]!);
    return list[index];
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

    const draftOf = (workflowId: string, stepId: string, state: string, previousLevel: string | null = null) => ({
      __typename: 'WorkflowDraft',
      workflowId,
      stepId,
      state,
      kept: null,
      previousLevel,
    });
    const created = (overrides: Partial<CharacterFixture>) => {
      const character = characterFixture({
        id: `character-${characters.length + 1}`,
        rulePlugin: characters[0]?.rulePlugin ?? newPlugin,
        ...overrides,
      });
      characters.push(character);
      return { [field]: { character, errors: null } };
    };
    const changed = (overrides: Partial<CharacterFixture>) => ({
      [field]: { character: update(input.id, (character) => ({ ...character, ...overrides })), errors: null },
    });
    switch (field) {
      case 'startCharacter':
        return created({ draft: draftOf(input.workflowId!, 'class', JSON.stringify(newState)) });
      case 'startOwnCharacter':
        return created({ currentCampaign: null, assignments: [] });
      case 'startCampaignCharacter':
        return created({
          owner: input.ownerId ? ownerFixture(input.ownerId, 'Ada') : null,
          viewerIsOwner: false,
          viewerCanChangeOwner: true,
        });
      case 'changeCharacterAliases':
        return changed({ aliases: input.aliases! });
      case 'changeCharacterDetails': {
        const state = JSON.parse(characters.find(({ id }) => id === input.id)!.state!) as CharacterDraft;
        const details = { ...(state.data?.details as Record<string, string> | undefined) };
        for (const { fieldId, text } of input.changes as unknown as { fieldId: string; text: string | null }[]) {
          if (text === null) {
            delete details[fieldId];
          } else {
            details[fieldId] = text;
          }
        }
        return changed({ state: JSON.stringify({ ...state, data: { ...state.data, details } }) });
      }
      case 'changeCharacterName':
        return changed({ name: input.name!.trim() });
      case 'changeCharacterImages':
        return changed({ images: characterImagesFixture(input.images!.avatarImageId, input.images!.coverImageId) });
      case 'changeCharacterStatus':
        return changed({ status: input.status! });
      case 'assignCharacter':
        return changed({ currentCampaign: characterCampaignFixture({ campaignId: input.campaignId }) });
      case 'removeCharacterFromCampaign':
        return {
          [field]: {
            character: update(input.id, (character) => ({
              ...character,
              currentCampaign: null,
              viewerCanEdit: character.viewerIsOwner,
            })),
            errors: null,
          },
        };
      case 'changeCharacterOwner':
        return changed({ owner: input.ownerId ? ownerFixture(input.ownerId, 'Ada') : null, viewerIsOwner: false });
      case 'transferCharacter': {
        const campaign = characterCampaignFixture({ campaignId: input.campaignId, name: 'Second Table' });
        return created({
          ...characters.find(({ id }) => id === input.id),
          id: 'character-copy',
          currentCampaign: campaign,
          assignments: [assignmentFixture({ campaign })],
        });
      }
      case 'saveCharacterDraft':
        return {
          [field]: {
            character: update(input.id, (character) => ({
              ...character,
              name: character.status === 'DRAFT' ? (input.name ?? null) : character.name,
              draft: draftOf(character.draft!.workflowId, input.stepId!, input.state!, character.draft!.previousLevel),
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
      case 'completeCharacterWorkflow': {
        const { state } = characters.find(({ id }) => id === input.id)!.draft!;
        const { level = 1, startLevel = 1 } = JSON.parse(state) as CharacterDraft;
        if (level < startLevel) {
          const next = characterForWorkflow(JSON.parse(state) as CharacterDraft, { id: 'level-up', kind: 'advance' });
          return changed({ draft: draftOf('level-up', 'training', JSON.stringify(next), state) });
        }
        return {
          [field]: {
            character: update(input.id, (character) => ({
              ...character,
              status: 'ACTIVE',
              state: character.draft!.state,
              draft: null,
            })),
            errors: null,
          },
        };
      }
      case 'returnToPreviousLevel': {
        const { previousLevel } = characters.find(({ id }) => id === input.id)!.draft!;
        return changed({ draft: draftOf('create', 'review', previousLevel!) });
      }
      case 'changeCharacterPlay': {
        const { play, lockedOptions } = characters.find(({ id }) => id === input.id)!;
        const merged = mergePatch(JSON.parse(play ?? '{}') as CharacterPlay, JSON.parse(input.patch!) as PlayPatch);
        const carried = Object.values(merged.inventory ?? {}).flatMap((item) => ('entry' in item ? [item.entry] : []));
        return changed({
          play: JSON.stringify(merged),
          lockedOptions: lockedOptions.filter(
            ({ isItem, entryId }) => !isItem || !merged.inventory || carried.includes(entryId as string),
          ),
        });
      }
      case 'changeCharacterChoices': {
        const state = JSON.parse(characters.find(({ id }) => id === input.id)!.state!) as CharacterDraft;
        const choices = { ...state.choices };
        for (const { key, selection } of input.changes!) {
          if (selection === null) {
            delete choices[key];
          } else {
            choices[key] = JSON.parse(selection) as ChoiceSelection;
          }
        }
        const left = Object.fromEntries(Object.entries(choices).filter(([key]) => !closes.has(key)));
        return changed({ state: JSON.stringify({ ...state, choices: left }) });
      }
      case 'refreshCharacterCalculation':
        return changed({ isCalculationOutdated: false });
      case 'discardCharacterWorkflow':
        return changed({ draft: null });
      case 'deleteCharacter':
        return { deleteCharacter: { id: input.id, errors: null } };
      default:
        return { [field]: { character: { __typename: 'Character', id: input.id }, errors: null } };
    }
  };

  return { onMutation, calls, fail, closes };
}
