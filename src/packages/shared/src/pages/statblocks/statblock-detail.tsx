import { useLingui } from '@lingui/react/macro';
import { FileQuestion } from 'lucide-react';
import { graphql, useLazyLoadQuery } from 'react-relay';

import { EmptyState } from '@lorewyrm/design-system';

import { useLocale } from '../../i18n/locale-provider';
import { StatblockDocument, type StatblockDocumentProps } from '../../statblocks/statblock-document';
import type { statblockDetailQuery } from './__generated__/statblockDetailQuery.graphql';

export type StatblockDetailProps = Omit<StatblockDocumentProps, 'statblock'> & {
  campaignId: string;
  statblockId: string;
  fetchKey: number;
};

export function StatblockDetail({ campaignId, statblockId, fetchKey, ...props }: StatblockDetailProps) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const { statblock } = useLazyLoadQuery<statblockDetailQuery>(
    graphql`
      query statblockDetailQuery($id: ID!, $locale: String!) {
        statblock(id: $id) {
          id
          campaignId
          ...statblockDocument_statblock
        }
      }
    `,
    { id: statblockId, locale },
    { fetchPolicy: 'store-and-network', fetchKey },
  );

  if (statblock?.campaignId !== campaignId) {
    return <EmptyState icon={<FileQuestion />} title={t`This stat block was not found`} />;
  }

  return <StatblockDocument key={statblock.id} statblock={statblock} {...props} />;
}
