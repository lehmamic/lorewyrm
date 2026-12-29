import { useLingui } from '@lingui/react/macro';
import { graphql } from 'react-relay';

import type { SelectOption } from '@lorewyrm/design-system';

import { usePersonName } from '../members/use-person-name';
import { useRevisitedQuery } from '../relay/use-revisited-query';
import type { usePlayerOptionsQuery } from './__generated__/usePlayerOptionsQuery.graphql';

export const noPlayer = 'none';

export function usePlayerOptions(campaignId: string): SelectOption[] {
  const { t } = useLingui();
  const personName = usePersonName();
  const data = useRevisitedQuery<usePlayerOptionsQuery>(
    graphql`
      query usePlayerOptionsQuery($id: ID!) {
        campaign(id: $id) {
          id
          membership {
            members {
              userId
              displayName
              email
            }
          }
        }
      }
    `,
    { id: campaignId },
  );

  return [
    { value: noPlayer, label: t`Nobody yet` },
    ...(data.campaign?.membership.members ?? []).map((member) => ({
      value: member.userId,
      label: personName(member),
    })),
  ];
}
