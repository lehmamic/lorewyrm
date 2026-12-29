import { Plural } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Text, TextColor, TextElement, TextSize } from '@lorewyrm/design-system';

import { PickerCount, PickerStatusRow } from './entry-search-list.styled';

export function PickerStatus({ total, children }: { total: number; children: ReactNode }) {
  return (
    <PickerStatusRow role="status">
      {children && (
        <Text as={TextElement.Span} size={TextSize.Small} color={TextColor.Secondary}>
          {children}
        </Text>
      )}
      {total > 0 && (
        <PickerCount>
          <Plural value={total} one="# match" other="# matches" />
        </PickerCount>
      )}
    </PickerStatusRow>
  );
}
