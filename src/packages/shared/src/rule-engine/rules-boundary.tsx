import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';
import { graphql, useFragment, useRelayEnvironment } from 'react-relay';

import { Alert, Button, Spinner, Tone } from '@dm-tool/design-system';
import type { PluginPack } from '@dm-tool/system-api';

import { QueryBoundary } from '../relay/query-boundary';
import type { rulesBoundary_plugin$key } from './__generated__/rulesBoundary_plugin.graphql';
import type { useRules_plugin$key } from './__generated__/useRules_plugin.graphql';
import { forgetPluginSource } from './use-plugin-source';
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
  const environment = useRelayEnvironment();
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

  const retry = (reset: () => void) => {
    forgetPluginSource(environment, version);
    reset();
  };

  return (
    <QueryBoundary
      fallback={<Spinner label={t`Loading the rule system`} />}
      errorFallback={(reset) => (
        <Alert
          tone={Tone.Danger}
          title={t`The rule system could not be loaded`}
          description={t`Check your connection. Nothing is lost.`}
          action={<Button onClick={() => retry(reset)}>{t`Try again`}</Button>}
        />
      )}
    >
      <LoadedRulesScope plugin={version}>{children}</LoadedRulesScope>
    </QueryBoundary>
  );
}
