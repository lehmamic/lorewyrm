import { Fragment } from 'react';

import { EntryName } from './entry-name';
import { PluginText } from './plugin-text';
import type { TextPart } from './text-part';

type TextPartsProps = { parts: readonly TextPart[]; self?: string; isInText?: boolean };

export function TextParts({ parts, self, isInText = parts.length > 1 }: TextPartsProps) {
  return parts.map((part, position) => (
    <Fragment key={position}>
      {part.kind === 'entry' ? (
        <EntryName entryId={part.entryId} isInText={isInText}>
          {part.text}
        </EntryName>
      ) : (
        <PluginText self={self}>{part.text}</PluginText>
      )}
    </Fragment>
  ));
}
