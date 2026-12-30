import { useCallback, useMemo } from 'react';
import { fetchQuery, graphql, useFragment, useRelayEnvironment } from 'react-relay';

import { useEncounterQueue } from '../encounters/encounter-queue';
import { useLocale } from '../i18n/locale-provider';
import { useQueuedValue } from '../relay/use-queued-value';
import type { useEncounterHazards_encounter$key } from './__generated__/useEncounterHazards_encounter.graphql';
import type { useEncounterHazardsQuery } from './__generated__/useEncounterHazardsQuery.graphql';
import { type HazardRow, hazardRowsOf } from './hazard-row';
import { useChangeEncounterHazardsMutation } from './use-change-encounter-hazards-mutation';

const query = graphql`
  query useEncounterHazardsQuery($id: ID!) {
    encounter(id: $id) {
      hazards {
        id
        name
        entryId
        quantity
        note
        initiative
        level
      }
    }
  }
`;

export type ChangeHazards = (update: (current: readonly HazardRow[]) => readonly HazardRow[]) => void;

export function useEncounterHazards(encounterRef: useEncounterHazards_encounter$key) {
  const { locale } = useLocale();
  const environment = useRelayEnvironment();
  const { execute } = useChangeEncounterHazardsMutation();
  const { id, hazards } = useFragment(
    graphql`
      fragment useEncounterHazards_encounter on Encounter {
        id
        hazards {
          id
          name
          entryId
          quantity
          note
          initiative
          level
        }
      }
    `,
    encounterRef,
  );
  const saved = useMemo(() => hazardRowsOf(hazards), [hazards]);
  const save = useCallback(
    (rows: readonly HazardRow[]) => execute({ input: { id, hazards: [...rows] }, locale }),
    [execute, id, locale],
  );
  const load = useCallback(async () => {
    const data = await fetchQuery<useEncounterHazardsQuery>(environment, query, { id }).toPromise();
    return hazardRowsOf(data?.encounter?.hazards ?? []);
  }, [environment, id]);
  const { value: rows, change } = useQueuedValue<readonly HazardRow[]>(saved, save, load, {
    loadsBeforeChange: true,
    queue: useEncounterQueue(),
  });

  return { rows, change };
}
