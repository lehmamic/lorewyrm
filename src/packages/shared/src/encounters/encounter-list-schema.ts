import { type PlayedFilter, playedParameter } from '../played/played-filter';
import { choiceParameter, optionalParameter, type UrlSchema } from '../routing/url-state';

export const EncounterGrouping = {
  None: 'none' as EncounterGrouping,
  Scene: 'scene' as EncounterGrouping,
  Session: 'session' as EncounterGrouping,
};
export type EncounterGrouping = 'none' | 'scene' | 'session';

export type EncounterListState = {
  scene: string | null;
  session: string | null;
  played: PlayedFilter;
  grouping: EncounterGrouping;
};

export const encounterListSchema: UrlSchema<EncounterListState> = {
  scene: optionalParameter('scene'),
  session: optionalParameter('session'),
  played: playedParameter,
  grouping: choiceParameter('group', Object.values(EncounterGrouping), EncounterGrouping.None),
};
