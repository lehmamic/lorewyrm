import { Text, TextColor, TextSize } from '@lorewyrm/design-system';

import { ContentPackStateBadge } from '../content-packs/content-pack-state-badge';
import { useDateFormat } from '../i18n/format-date';
import { parseInstant } from '../relay/scalars';
import type { ContentPack } from './use-extensions';

export function ContentPackStatus({ pack }: { pack: ContentPack }) {
  const { formatInstant } = useDateFormat();
  const { isFromPlugin, retiredAt } = pack;

  return (
    <>
      <ContentPackStateBadge isFromPlugin={isFromPlugin} isRetired={retiredAt != null} />
      {retiredAt != null && (
        <Text size={TextSize.Small} color={TextColor.Muted}>
          {formatInstant(parseInstant(retiredAt))}
        </Text>
      )}
    </>
  );
}
