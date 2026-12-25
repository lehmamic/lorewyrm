import { Plural } from '@lingui/react/macro';

import { PrintNoteText } from './print-sheet.styled';

export function PrintNote({ count }: { count: number }) {
  return (
    <PrintNoteText>
      <Plural value={count} one="# more in the digital sheet" other="# more in the digital sheet" />
    </PrintNoteText>
  );
}
