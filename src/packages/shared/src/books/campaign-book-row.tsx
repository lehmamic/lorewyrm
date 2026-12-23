import { useLingui } from '@lingui/react/macro';
import { useId, useLayoutEffect, useRef } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Badge, formatMonthYear, SettingRow, Switch, Tone } from '@lorewyrm/design-system';

import { useLocale } from '../i18n/locale-provider';
import { parseLocalDate } from '../relay/scalars';
import type { campaignBookRow_book$key } from './__generated__/campaignBookRow_book.graphql';

const monthLength = 'yyyy-MM'.length;

type CampaignBookRowProps = {
  book: campaignBookRow_book$key;
  isProcessing: boolean;
  restoresFocus: boolean;
  onChange: (bookId: string, checked: boolean) => void;
};

export function CampaignBookRow({ book, isProcessing, restoresFocus, onChange }: CampaignBookRowProps) {
  const { t } = useLingui();
  const labelId = useId();
  const switchRef = useRef<HTMLButtonElement>(null);
  const { locale } = useLocale();
  const data = useFragment(
    graphql`
      fragment campaignBookRow_book on CampaignBook {
        id
        bookId
        name
        published
        isOpen
        unlockedByViewer
        viewerCanUnlock
      }
    `,
    book,
  );
  const month = data.published?.slice(0, monthLength);
  const published = month && formatMonthYear(parseLocalDate(`${month}-01`), locale);
  const hints = [
    published && t`Published ${published}`,
    data.isOpen && !data.unlockedByViewer && t`Unlocked by another game master.`,
  ].filter(Boolean);

  useLayoutEffect(() => {
    if (restoresFocus && document.activeElement === document.body) {
      switchRef.current?.focus();
    }
  }, [restoresFocus]);

  return (
    <SettingRow label={data.name} labelId={labelId} hint={hints.length > 0 ? hints.join(' \u00b7 ') : undefined}>
      {data.viewerCanUnlock ? (
        <Switch
          ref={switchRef}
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
