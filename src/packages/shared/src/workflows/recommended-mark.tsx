import { useLingui } from '@lingui/react/macro';
import { Star } from 'lucide-react';

import { Tag, Tone } from '@lorewyrm/design-system';
import type { PluginPack } from '@lorewyrm/plugin-api';

import { useEntryName } from './use-entry-name';

export function RecommendedMark({ pack, from }: { pack: PluginPack; from: string | undefined }) {
  const { t } = useLingui();
  const name = useEntryName(pack, from);

  return (
    <Tag tone={Tone.Accent} icon={<Star aria-hidden />} isWrapping>
      {name ? t`Important for ${name}` : t`Important`}
    </Tag>
  );
}
