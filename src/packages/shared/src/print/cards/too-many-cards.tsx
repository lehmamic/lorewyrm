import { Plural, useLingui } from '@lingui/react/macro';
import { Layers } from 'lucide-react';

import { ContentArea, ContentWidth, EmptyState } from '@lorewyrm/design-system';

export const maximumCards = 200;

export function TooManyCards({ count }: { count: number }) {
  const { t } = useLingui();

  return (
    <ContentArea width={ContentWidth.Form}>
      <EmptyState
        icon={<Layers />}
        title={
          <Plural
            value={count}
            one="# card is too many to print at once"
            other="# cards are too many to print at once"
          />
        }
        description={t`Up to ${maximumCards} cards can be printed. Go back and use a narrower filter.`}
      />
    </ContentArea>
  );
}
