import { choiceParameter, type UrlSchema } from '../routing/url-state';

export const PlayedFilter = {
  Show: 'show' as PlayedFilter,
  Hide: 'hide' as PlayedFilter,
};
export type PlayedFilter = 'show' | 'hide';

export const playedParameter = choiceParameter('played', Object.values(PlayedFilter), PlayedFilter.Show);

export const playedSchema: UrlSchema<{ played: PlayedFilter }> = { played: playedParameter };
