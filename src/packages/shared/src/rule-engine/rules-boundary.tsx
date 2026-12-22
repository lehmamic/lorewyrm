import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Alert, Spinner, Tone } from '@lorewyrm/design-system';
import type { PluginPack } from '@lorewyrm/plugin-api';

import type { rulesBoundary_plugin$key } from './__generated__/rulesBoundary_plugin.graphql';
import type { useRules_plugin$key } from './__generated__/useRules_plugin.graphql';
import { RulesRequestBoundary } from './rules-request-boundary';
import { RulePluginStatus } from './use-rule-plugin-bundle';
import { useRules } from './use-rules';

export type LoadedRules = { pack: PluginPack; pluginId: string };

type RulesBoundaryProps = {
  plugin: rulesBoundary_plugin$key | null | undefined;
  children: (rules: LoadedRules) => ReactNode;
};

type LoadedRulesScopeProps = Pick<RulesBoundaryProps, 'children'> & { plugin: useRules_plugin$key };

function LoadedRulesScope({ plugin, children }: LoadedRulesScopeProps) {
  const { t } = useLingui();
  const { status, pack, pluginId } = useRules(plugin);

  if (status === RulePluginStatus.Loading) {
    return <Spinner label={t`Loading the rule system`} />;
  }
  if (status !== RulePluginStatus.Ready || !pack || !pluginId) {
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

export function RulesBoundary({ plugin, children }: RulesBoundaryProps) {
  const { t } = useLingui();
  const version = useFragment(
    graphql`
      fragment rulesBoundary_plugin on RulePlugin {
        systemId
        version
        ...useRules_plugin
      }
    `,
    plugin,
  );

  if (!version) {
    return (
      <Alert
        tone={Tone.Info}
        title={t`This rule system has no plugin`}
        description={t`Characters and stat blocks need a rule system with a plugin.`}
      />
    );
  }

  return (
    <RulesRequestBoundary plugin={version}>
      <LoadedRulesScope plugin={version}>{children}</LoadedRulesScope>
    </RulesRequestBoundary>
  );
}
