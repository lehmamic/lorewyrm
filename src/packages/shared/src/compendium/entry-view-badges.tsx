import { Badge, Tone } from '@lorewyrm/design-system';

import type { EntryBadge } from './entry-badge';
import { EntryBadges } from './entry-card.styled';

export function EntryViewBadges({ badges }: { badges: readonly EntryBadge[] }) {
  return badges.length === 0 ? null : (
    <EntryBadges>
      {badges.map(({ id, label }) => (
        <Badge key={id} tone={Tone.Spell}>
          {label}
        </Badge>
      ))}
    </EntryBadges>
  );
}
