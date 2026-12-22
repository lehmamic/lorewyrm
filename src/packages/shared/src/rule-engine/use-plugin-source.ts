import { use, useCallback, useEffect, useSyncExternalStore } from 'react';
import { fetchQuery, graphql, useRelayEnvironment } from 'react-relay';
import type { IEnvironment } from 'relay-runtime';

import { pluginKey } from '@lorewyrm/plugin-api';

import type { usePluginSourceQuery } from './__generated__/usePluginSourceQuery.graphql';
import type { RulePluginSource } from './use-rule-plugin-bundle';

const failureLifetime = 5000;

export type PluginVersion = { systemId: string; version: string };

type Loads = {
  requests: Map<string, Promise<RulePluginSource | null>>;
  sources: Map<string, RulePluginSource | null>;
  failures: Set<string>;
  listeners: Set<() => void>;
};

const loadsByStore = new WeakMap<ReturnType<IEnvironment['getStore']>, Loads>();
const nothing = Promise.resolve(null);

function loadsOf(environment: IEnvironment): Loads {
  const store = environment.getStore();
  const loads: Loads = loadsByStore.get(store) ?? {
    requests: new Map(),
    sources: new Map(),
    failures: new Set(),
    listeners: new Set(),
  };
  loadsByStore.set(store, loads);
  return loads;
}

const keyOf = ({ systemId, version }: PluginVersion) => pluginKey({ id: systemId, version });

function notify({ listeners }: Loads) {
  listeners.forEach((listener) => listener());
}

export function loadPluginSource(environment: IEnvironment, plugin: PluginVersion): Promise<RulePluginSource | null> {
  const loads = loadsOf(environment);
  const { requests, sources, failures } = loads;
  const key = keyOf(plugin);
  const known = requests.get(key);
  if (known) {
    return known;
  }
  if (failures.delete(key)) {
    // Why: a load can start while React renders, when other components must not be updated.
    queueMicrotask(() => notify(loads));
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
      failures.delete(key);
      notify(loads);
      return source;
    });
  requests.set(key, load);
  // Why: React reads the failed promise again before it shows the error, so it must not vanish at once.
  load.catch(() => {
    if (requests.get(key) === load) {
      failures.add(key);
      notify(loads);
      setTimeout(() => requests.get(key) === load && requests.delete(key), failureLifetime);
    }
  });
  return load;
}

export function forgetPluginSource(environment: IEnvironment, plugin: PluginVersion) {
  const loads = loadsOf(environment);
  loads.requests.delete(keyOf(plugin));
  if (loads.failures.delete(keyOf(plugin))) {
    notify(loads);
  }
}

export function usePluginSource(plugin: PluginVersion | null | undefined): RulePluginSource | null {
  const environment = useRelayEnvironment();
  return use(plugin ? loadPluginSource(environment, plugin) : nothing);
}

function useLoads(environment: IEnvironment) {
  const loads = loadsOf(environment);
  const subscribe = useCallback(
    (listener: () => void) => {
      loads.listeners.add(listener);
      return () => loads.listeners.delete(listener);
    },
    [loads],
  );
  return { loads, subscribe };
}

export type PluginSourceFailure = { hasFailed: boolean; retry: () => void };

export function usePluginSourceFailure(plugin: PluginVersion | null | undefined): PluginSourceFailure {
  const environment = useRelayEnvironment();
  const { loads, subscribe } = useLoads(environment);

  return {
    hasFailed: useSyncExternalStore(subscribe, () => !!plugin && loads.failures.has(keyOf(plugin))),
    retry: () => {
      if (plugin) {
        forgetPluginSource(environment, plugin);
        loadPluginSource(environment, plugin).catch(() => undefined);
      }
    },
  };
}

export function useQuietPluginSource(plugin: PluginVersion | null | undefined): RulePluginSource | null | undefined {
  const environment = useRelayEnvironment();
  const { systemId, version } = plugin ?? {};
  const { loads, subscribe } = useLoads(environment);

  useEffect(() => {
    if (systemId !== undefined && version !== undefined) {
      loadPluginSource(environment, { systemId, version }).catch(() => undefined);
    }
  }, [environment, systemId, version]);

  return useSyncExternalStore(subscribe, () => (plugin ? loads.sources.get(keyOf(plugin)) : null));
}
