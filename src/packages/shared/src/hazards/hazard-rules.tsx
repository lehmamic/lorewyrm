import { type ReactNode, useEffect, useState } from 'react';
import { graphql, useFragment } from 'react-relay';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { QueryBoundary } from '../relay/query-boundary';
import type { ReplacedEntry } from '../rule-engine/rule-entries/rule-entry';
import { RulePluginStatus } from '../rule-engine/use-rule-plugin-bundle';
import { useRules } from '../rule-engine/use-rules';
import type { hazardRules_plugin$data, hazardRules_plugin$key } from './__generated__/hazardRules_plugin.graphql';

export type LoadedHazardRules = {
  // Null while the plugin cannot run
  pluginId: string | null;
  entryTypes: readonly string[];
  systemId: string;
  pack: PluginPack;
  replacedEntries: readonly ReplacedEntry[];
};

const noTypes: readonly string[] = [];

type LoaderProps = { plugin: hazardRules_plugin$data; onLoad: (rules: LoadedHazardRules | null) => void };

function Loader({ plugin, onLoad }: LoaderProps) {
  const { status, pack, pluginId, replacedEntries } = useRules(plugin);
  const running = status === RulePluginStatus.Ready ? pluginId : null;
  const { systemId } = plugin;

  useEffect(() => {
    onLoad(
      pack
        ? { pluginId: running, entryTypes: pack.hazards?.entryTypes ?? noTypes, systemId, pack, replacedEntries }
        : null,
    );
  }, [onLoad, pack, replacedEntries, running, systemId]);

  return null;
}

type HazardRulesProps = {
  plugin: hazardRules_plugin$key | null | undefined;
  children: (rules: LoadedHazardRules | null) => ReactNode;
};

// Loads beside its children, so that nothing typed is lost when the plugin arrives.
export function HazardRules({ plugin: pluginRef, children }: HazardRulesProps) {
  const plugin = useFragment(
    graphql`
      fragment hazardRules_plugin on RulePlugin {
        systemId
        version
        ...useRules_plugin
      }
    `,
    pluginRef,
  );
  const [rules, setRules] = useState<LoadedHazardRules | null>(null);

  return (
    <>
      {plugin && (
        <QueryBoundary fallback={null} errorFallback={null}>
          <Loader plugin={plugin} onLoad={setRules} />
        </QueryBoundary>
      )}
      {children(rules)}
    </>
  );
}
