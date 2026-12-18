import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';

import { Alert, Spinner, Tone } from '@dm-tool/design-system';
import type { PluginPack } from '@dm-tool/system-api';

import type { useRules_plugin$key } from './__generated__/useRules_plugin.graphql';
import { RulePluginStatus } from './use-rule-plugin-bundle';
import { useRules } from './use-rules';

export type LoadedRules = { pack: PluginPack; pluginId: string };

type RulesBoundaryProps = {
  plugin: useRules_plugin$key | null | undefined;
  children: (rules: LoadedRules) => ReactNode;
};

export function RulesBoundary({ plugin, children }: RulesBoundaryProps) {
  const { t } = useLingui();
  const { status, pack, pluginId } = useRules(plugin);

  if (status === RulePluginStatus.None) {
    return (
      <Alert
        tone={Tone.Info}
        title={t`This rule system has no plugin`}
        description={t`Characters and stat blocks need a rule system with a plugin.`}
      />
    );
  }
  if (status === RulePluginStatus.Loading) {
    return <Spinner label={t`Loading the rule system`} />;
  }
  if (status === RulePluginStatus.Failed || !pack || !pluginId) {
    return (
      <Alert
        tone={Tone.Danger}
        title={t`The rule system could not be loaded`}
        description={t`Reload the page. Nothing is lost.`}
      />
    );
  }
  return children({ pack, pluginId });
}
