import { useLingui } from '@lingui/react/macro';
import { BookOpen } from 'lucide-react';

import { EmptyState } from '@lorewyrm/design-system';

import { useIsAdministrator } from '../account/use-is-administrator';

export function NoBooks({ campaignId }: { campaignId: string | null }) {
  const { t } = useLingui();
  const isAdministrator = useIsAdministrator();

  return isAdministrator && campaignId === null ? (
    <EmptyState
      icon={<BookOpen />}
      title={t`No book with text imported`}
      description={t`Books appear here once a content pack with their text is imported for this rule system.`}
    />
  ) : (
    <EmptyState
      icon={<BookOpen />}
      title={t`No books to read`}
      description={
        campaignId === null
          ? t`There are no free rules with text for this rule system. You find other books in the campaigns that unlock them.`
          : t`There are no free rules with text for this rule system. Other books appear here once a game master has unlocked them in the campaign settings.`
      }
    />
  );
}
