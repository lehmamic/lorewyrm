import { useLingui } from '@lingui/react/macro';
import { TriangleAlert } from 'lucide-react';

import { Badge, Tone } from '@lorewyrm/design-system';

import { adminPluginPath } from '../routing/app-path';
import { TextLink } from '../routing/text-link.styled';
import { AboveRowAction } from './above-row-action.styled';
import type { ContentPack, RulePlugin } from './use-extensions';

export function RequiredPlugin({ pack, plugins }: { pack: ContentPack; plugins: readonly RulePlugin[] }) {
  const { t } = useLingui();
  const plugin = plugins.find(({ systemId }) => systemId === pack.systemId);
  const { ruleSystemName } = pack;

  return plugin ? (
    <AboveRowAction>
      <TextLink to={adminPluginPath(plugin.systemId)}>{plugin.name}</TextLink>
    </AboveRowAction>
  ) : (
    <Badge tone={Tone.Warning} icon={<TriangleAlert aria-hidden />}>
      {t`Missing plugin: ${ruleSystemName}`}
    </Badge>
  );
}
