import { Archive, CircleCheck, PencilLine, Skull } from 'lucide-react';

import { Badge, Tone } from '@lorewyrm/design-system';

import { CharacterStatus } from './character-status';
import { useCharacterLabels } from './use-character-labels';

const looks = {
  DRAFT: { tone: Tone.Warning, Icon: PencilLine },
  ACTIVE: { tone: Tone.Success, Icon: CircleCheck },
  DEAD: { tone: Tone.Danger, Icon: Skull },
  RETIRED: { tone: Tone.Neutral, Icon: Archive },
};

export function CharacterStatusBadge({ status }: { status: string }) {
  const { statusLabel } = useCharacterLabels();
  const { tone, Icon } = looks[status as CharacterStatus] ?? looks[CharacterStatus.Active];

  return (
    <Badge tone={tone} icon={<Icon aria-hidden />}>
      {statusLabel(status)}
    </Badge>
  );
}
