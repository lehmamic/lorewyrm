import { Fragment } from 'react';

import { EntryName } from './entry-name';
import { PluginText } from './plugin-text';
import type { TextPart } from './text-part';

export function TextParts({ parts, self }: { parts: readonly TextPart[]; self?: string }) {
  return parts.map((part, position) => (
    <Fragment key={position}>
      {part.kind === 'entry' ? (
        <EntryName entryId={part.entryId} isInText={parts.length > 1}>
          {part.text}
        </EntryName>
      ) : (
        <PluginText self={self} isTermList={part.isTermList}>
          {part.text}
        </PluginText>
      )}
    </Fragment>
  ));
}
