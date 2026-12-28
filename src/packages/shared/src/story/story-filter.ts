import { choiceParameter, optionalParameter, pageParameter, type UrlSchema, urlSearchOf } from '../routing/url-state';
import { SessionLogKind } from '../session-logs/session-log-kind';

export const StoryOrder = {
  Newest: 'newest' as StoryOrder,
  Oldest: 'oldest' as StoryOrder,
};
export type StoryOrder = 'newest' | 'oldest';

export type StoryUrlState = { show: string | null; order: StoryOrder; as: string | null };

export const storySchema: UrlSchema<StoryUrlState> = {
  show: optionalParameter('show'),
  order: choiceParameter('order', [StoryOrder.Newest, StoryOrder.Oldest], StoryOrder.Newest),
  as: optionalParameter('as'),
};

export const storyPageSchema: UrlSchema<StoryUrlState & { page: number }> = {
  ...storySchema,
  page: pageParameter(),
};

export const asPlayersValue = 'players';

export const everything = 'all';
export const gameMasterLogShow = 'log';
export const summariesShow = 'summaries';
export const diaryShow = (characterId: string) => `diary-${characterId}`;

export function storySearch({ show, order, as }: StoryUrlState): string {
  return urlSearchOf(storySchema, { show, order, as });
}

export type StoryShow = { value: string; kind: SessionLogKind | null; characterId: string | null };

export function storyShowOf(show: string | null, characters: ReadonlyArray<{ characterId: string }>): StoryShow {
  if (show === gameMasterLogShow) {
    return { value: show, kind: SessionLogKind.GameMaster, characterId: null };
  }
  if (show === summariesShow) {
    return { value: show, kind: SessionLogKind.Summary, characterId: null };
  }
  const character = characters.find(({ characterId }) => diaryShow(characterId) === show);

  return character
    ? { value: diaryShow(character.characterId), kind: SessionLogKind.Diary, characterId: character.characterId }
    : { value: everything, kind: null, characterId: null };
}
