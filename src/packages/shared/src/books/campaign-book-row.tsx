import { useLingui } from '@lingui/react/macro';
import { useId } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Badge, SettingRow, Switch, Tone } from '@lorewyrm/design-system';

import type { campaignBookRow_book$key } from './__generated__/campaignBookRow_book.graphql';

type CampaignBookRowProps = {
  book: campaignBookRow_book$key;
  isProcessing: boolean;
  onChange: (bookId: string, checked: boolean) => void;
};

export function CampaignBookRow({ book, isProcessing, onChange }: CampaignBookRowProps) {
  const { t } = useLingui();
  const labelId = useId();
  const data = useFragment(
    graphql`
      fragment campaignBookRow_book on CampaignBook {
        id
        bookId
        name
        isOpen
        unlockedByViewer
        viewerCanUnlock
      }
    `,
    book,
  );
  const isOpenThroughOthers = data.isOpen && !data.unlockedByViewer;

  return (
    <SettingRow
      label={data.name}
      labelId={labelId}
      hint={isOpenThroughOthers ? t`Unlocked by another game master.` : undefined}
    >
      {data.viewerCanUnlock ? (
        <Switch
          aria-labelledby={labelId}
          aria-busy={isProcessing}
          checked={data.unlockedByViewer}
          onCheckedChange={(checked) => onChange(data.bookId, checked)}
        />
      ) : (
        <Badge tone={Tone.Success}>{t`Unlocked`}</Badge>
      )}
    </SettingRow>
  );
}
