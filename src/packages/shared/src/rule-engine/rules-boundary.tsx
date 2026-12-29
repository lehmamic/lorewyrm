import { useLingui } from '@lingui/react/macro';
import type { ReactNode } from 'react';
import { graphql, useFragment } from 'react-relay';

import { Alert, Spinner, Tone } from '@lorewyrm/design-system';
import type { PluginPack } from '@lorewyrm/plugin-api';

import type { rulesBoundary_plugin$key } from './__generated__/rulesBoundary_plugin.graphql';
import type { useRules_plugin$key } from './__generated__/useRules_plugin.graphql';
import { PluginError } from './plugin-error';
import { PluginErrorKind } from './plugin-error-kind';
import type { ReplacedEntry } from './rule-entries/rule-entry';
import { RulesNeedUpdate } from './rules-need-update';
import { RulesRequestBoundary } from './rules-request-boundary';
import { RulePluginStatus } from './use-rule-plugin-bundle';
import { useRules } from './use-rules';

export type LoadedRules = {
  pack: PluginPack;
  replacedEntries: readonly ReplacedEntry[];
  pluginId: string;
  systemId: string;
  api: string;
};

type RulesBoundaryProps = {
  plugin: rulesBoundary_plugin$key | null | undefined;
  needsClientUpdate: boolean;
  storedValues?: ReactNode;
  withoutRules?: ReactNode;
  children: (rules: LoadedRules) => ReactNode;
};

type LoadedRulesScopeProps = Pick<RulesBoundaryProps, 'children' | 'storedValues' | 'withoutRules'> & {
  plugin: useRules_plugin$key;
  systemId: string;
};

function UpdateHint({ storedValues, withoutRules }: Pick<RulesBoundaryProps, 'storedValues' | 'withoutRules'>) {
  return (
    <>
      <RulesNeedUpdate />
      {storedValues}
      {withoutRules}
    </>
  );
}

function LoadedRulesScope({ plugin, systemId, storedValues, withoutRules, children }: LoadedRulesScopeProps) {
  const { t } = useLingui();
  const { status, pack, replacedEntries, pluginId, api, error } = useRules(plugin);

  if (status === RulePluginStatus.Loading) {
    return <Spinner label={t`Loading the rule system`} />;
  }
  if (error instanceof PluginError && error.kind === PluginErrorKind.UnsupportedApi) {
    return <UpdateHint storedValues={storedValues} withoutRules={withoutRules} />;
  }
  if (status !== RulePluginStatus.Ready || !pack || !pluginId || !api) {
    return (
      <>
        <Alert
          tone={Tone.Danger}
          title={t`The rule system could not be loaded`}
          description={t`Reload the page. Nothing is lost.`}
        />
        {withoutRules}
      </>
    );
  }
  return children({ pack, replacedEntries, pluginId, systemId, api });
}

export function RulesBoundary({ plugin, needsClientUpdate, storedValues, withoutRules, children }: RulesBoundaryProps) {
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

  if (needsClientUpdate) {
    return <UpdateHint storedValues={storedValues} withoutRules={withoutRules} />;
  }
  if (!version) {
    return (
      <>
        <Alert
          tone={Tone.Info}
          title={t`This rule system has no plugin`}
          description={t`Characters and stat blocks need a rule system with a plugin.`}
        />
        {withoutRules}
      </>
    );
  }

  return (
    <RulesRequestBoundary plugin={version} withoutRules={withoutRules}>
      <LoadedRulesScope
        plugin={version}
        systemId={version.systemId}
        storedValues={storedValues}
        withoutRules={withoutRules}
      >
        {children}
      </LoadedRulesScope>
    </RulesRequestBoundary>
  );
}
