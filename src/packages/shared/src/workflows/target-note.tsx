import { Lock } from 'lucide-react';

import { TextParts } from '../links/text-parts';
import type { OptionView } from './option-view';
import { TargetLock, TargetText } from './target-note.styled';

export function targetNote({ description, lockedReason }: OptionView, hint?: string) {
  if (!description && !lockedReason && !hint) {
    return undefined;
  }
  return (
    <>
      {description && (
        <TargetText>
          <TextParts parts={description} />
        </TargetText>
      )}
      {lockedReason && (
        <TargetLock>
          <Lock aria-hidden />
          {lockedReason}
        </TargetLock>
      )}
      {hint && <TargetText>{hint}</TargetText>}
    </>
  );
}
