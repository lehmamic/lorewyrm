import { useLingui } from '@lingui/react/macro';

import { Heading, HeadingSize } from '@lorewyrm/design-system';
import type { PluginPack } from '@lorewyrm/plugin-api';

import { useLoadRuleEntries } from '../rule-engine/rule-entries/use-load-rule-entries';
import { GainsRoot } from './gains-list.styled';
import { SelectedEntry } from './steps/selected-entry';

type GainsListProps = { entryIds: readonly string[]; pack: PluginPack; pluginId: string };

export function GainsList({ entryIds, pack, pluginId }: GainsListProps) {
  const { t } = useLingui();
  useLoadRuleEntries(entryIds);

  return (
    <GainsRoot aria-label={t`What you gain`}>
      <Heading level={3} size={HeadingSize.Small}>
        {t`What you gain`}
      </Heading>
      {entryIds.map((id) => (
        <SelectedEntry key={id} entryId={id} pack={pack} pluginId={pluginId} />
      ))}
    </GainsRoot>
  );
}
