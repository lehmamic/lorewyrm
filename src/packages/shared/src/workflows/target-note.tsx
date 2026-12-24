import { Lock } from 'lucide-react';

import type { OptionView } from './option-view';
import { TargetLock, TargetText } from './target-note.styled';

export function targetNote({ description, lockedReason }: OptionView, hint?: string) {
  if (!description && !lockedReason && !hint) {
    return undefined;
  }
  return (
    <>
      {description && <TargetText>{description}</TargetText>}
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
