import { Lock } from 'lucide-react';

import { TextParts } from '../links/text-parts';
import { lockedReasonOf, type OptionView } from './option-view';
import { TargetLock, TargetText } from './target-note.styled';

export function targetNote({ description, status }: Pick<OptionView, 'description' | 'status'>, hint?: string) {
  const lockedReason = lockedReasonOf(status);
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
