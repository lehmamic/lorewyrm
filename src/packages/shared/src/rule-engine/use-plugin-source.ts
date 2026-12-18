import { use, useCallback, useEffect, useSyncExternalStore } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';
import type { IEnvironment } from 'relay-runtime';

import { pluginKey } from '@dm-tool/system-api';

import type { usePluginSourceQuery } from './__generated__/usePluginSourceQuery.graphql';
import type { RulePluginSource } from './use-rule-plugin-bundle';

const failureLifetime = 5000;

export type PluginVersion = { systemId: string; version: string };

type Loads = {
  requests: Map<string, Promise<RulePluginSource | null>>;
  sources: Map<string, RulePluginSource | null>;
  listeners: Set<() => void>;
};

const loadsByEnvironment = new WeakMap<IEnvironment, Loads>();
const nothing = Promise.resolve(null);

function loadsOf(environment: IEnvironment): Loads {
  const loads: Loads = loadsByEnvironment.get(environment) ?? {
    requests: new Map(),
    sources: new Map(),
    listeners: new Set(),
  };
  loadsByEnvironment.set(environment, loads);
  return loads;
}

const keyOf = ({ systemId, version }: PluginVersion) => pluginKey({ id: systemId, version });

export function loadPluginSource(environment: IEnvironment, plugin: PluginVersion): Promise<RulePluginSource | null> {
  const { requests, sources, listeners } = loadsOf(environment);
  const key = keyOf(plugin);
  const known = requests.get(key);
  if (known) {
    return known;
  }
  const { systemId, version } = plugin;
  const load = fetchQuery<usePluginSourceQuery>(
    environment,
    graphql`
      query usePluginSourceQuery($systemId: String!, $version: String!) {
        rulePlugin(systemId: $systemId, version: $version) {
          systemId
          version
          manifest
          script
          pack
        }
      }
    `,
    { systemId, version },
  )
    .toPromise()
    .then((data) => {
      const source = data?.rulePlugin ?? null;
      sources.set(key, source);
      listeners.forEach((listener) => listener());
      return source;
    });
  requests.set(key, load);
  // Why: React reads the failed promise again before it shows the error, so it must not vanish at once.
  load.catch(() => setTimeout(() => requests.get(key) === load && requests.delete(key), failureLifetime));
  return load;
}

export function forgetPluginSource(environment: IEnvironment, plugin: PluginVersion) {
  loadsOf(environment).requests.delete(keyOf(plugin));
}

export function usePluginSource(plugin: PluginVersion | null | undefined): RulePluginSource | null {
  const environment = useRelayEnvironment();
  return use(plugin ? loadPluginSource(environment, plugin) : nothing);
}

export function useQuietPluginSource(plugin: PluginVersion | null | undefined): RulePluginSource | null | undefined {
  const environment = useRelayEnvironment();
  const { systemId, version } = plugin ?? {};
  const { sources, listeners } = loadsOf(environment);
  const subscribe = useCallback(
    (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    [listeners],
  );

  useEffect(() => {
    if (systemId !== undefined && version !== undefined) {
      loadPluginSource(environment, { systemId, version }).catch(() => undefined);
    }
  }, [environment, systemId, version]);

  return useSyncExternalStore(subscribe, () => (plugin ? sources.get(keyOf(plugin)) : null));
}
