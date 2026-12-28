import { useLingui } from '@lingui/react/macro';
import { Fragment, type ReactNode, useState } from 'react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { useIsAdministrator } from '../account/use-is-administrator';
import { searchableSystems } from '../compendium/searchable-systems';
import { RuleSystemSelect } from '../rule-systems/rule-system-select';
import type { searchedSystemQuery } from './__generated__/searchedSystemQuery.graphql';

export type SearchedSystemProps = {
  empty: ReactNode;
  children: (systemId: string) => ReactNode;
};

export function SearchedSystem({ empty, children }: SearchedSystemProps) {
  const { t } = useLingui();
  const isAdministrator = useIsAdministrator();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const { myCampaigns, ruleSystems } = useLazyLoadQuery<searchedSystemQuery>(
    graphql`
      query searchedSystemQuery {
        myCampaigns {
          id
          ruleSystem {
            id
          }
        }
        ruleSystems {
          id
          name
          status
          officialSettings
        }
      }
    `,
    {},
    { fetchPolicy: 'store-or-network' },
  );
  const systems = searchableSystems(myCampaigns, ruleSystems, isAdministrator);
  const systemId = systems.find(({ id }) => id === chosenId)?.id ?? systems[0]?.id;

  if (!systemId) {
    return empty;
  }

  return (
    <>
      {systems.length > 1 && (
        <RuleSystemSelect aria-label={t`Rule system`} systems={systems} value={systemId} onValueChange={setChosenId} />
      )}
      <Fragment key={systemId}>{children(systemId)}</Fragment>
    </>
  );
}
