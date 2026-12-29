import { useLingui } from '@lingui/react/macro';
import { Eye, EyeOff } from 'lucide-react';

import { AppThemeScope, Badge, Tone } from '@lorewyrm/design-system';

type SecretAudienceProps = { isReleased: boolean; viewerIsAuthor: boolean };

export function SecretAudience({ isReleased, viewerIsAuthor }: SecretAudienceProps) {
  const { t } = useLingui();
  const isPrivate = viewerIsAuthor && !isReleased;

  return (
    <AppThemeScope>
      <Badge
        tone={isPrivate ? Tone.Neutral : Tone.Accent}
        icon={isPrivate ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
      >
        {isPrivate ? t`Only you see this` : viewerIsAuthor ? t`Shared with the game master` : t`Shared with you`}
      </Badge>
    </AppThemeScope>
  );
}
