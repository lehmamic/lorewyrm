import { useCallback } from 'react';

import { urlSearchOf, useUrlState } from '../routing/url-state';
import { PlayedFilter, playedSchema } from './played-filter';

export function usePlayedFilter() {
  const [state, change] = useUrlState(playedSchema);
  const setHidesPlayed = useCallback(
    (hides: boolean) => change({ played: hides ? PlayedFilter.Hide : PlayedFilter.Show }),
    [change],
  );

  return {
    hidesPlayed: state.played === PlayedFilter.Hide,
    setHidesPlayed,
    search: urlSearchOf(playedSchema, state),
  };
}
