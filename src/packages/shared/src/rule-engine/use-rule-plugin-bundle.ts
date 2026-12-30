import { useEffect, useState } from 'react';
import { useSubscribeToInvalidationState } from 'react-relay';

import { type PluginBundle, pluginKey } from '@lorewyrm/plugin-api';

import type { PluginHost } from './plugin-host';
import { usePluginHost } from './plugin-host-context';

export const RulePluginStatus = {
  None: 'none' as RulePluginStatus,
  Loading: 'loading' as RulePluginStatus,
  Ready: 'ready' as RulePluginStatus,
  Failed: 'failed' as RulePluginStatus,
};
export type RulePluginStatus = 'none' | 'loading' | 'ready' | 'failed';

export type RulePluginSource = {
  systemId: string;
  version: string;
  manifest: string;
  script: string;
  pack: string;
  packValues?: string;
};

export type RulePluginState = {
  status: RulePluginStatus;
  pluginId: string | null;
  error: Error | null;
};

const loadedBundles = new WeakMap<PluginHost, Map<string, Promise<void>>>();

function loadOnce(host: PluginHost, source: RulePluginSource): Promise<void> {
  const loads = loadedBundles.get(host) ?? new Map<string, Promise<void>>();
  loadedBundles.set(host, loads);
  const key = pluginKey({ id: source.systemId, version: source.version });
  const existing = loads.get(key);
  if (existing) {
    return existing;
  }
  const load = Promise.resolve()
    .then(() => toBundle(source))
    .then((bundle) => host.load(bundle));
  load.catch(() => loads.delete(key));
  loads.set(key, load);
  return load;
}

function toBundle(source: RulePluginSource): PluginBundle {
  return {
    manifest: JSON.parse(source.manifest) as PluginBundle['manifest'],
    script: source.script,
    pack: JSON.parse(source.pack) as PluginBundle['pack'],
  };
}

type LoadResult = { key: string; error: Error | null };

export function useRulePluginBundle(source: RulePluginSource | null | undefined): RulePluginState {
  const host = usePluginHost();
  const { systemId, version, manifest, script, pack } = source ?? {};
  const key = source ? pluginKey({ id: source.systemId, version: source.version }) : null;
  const [result, setResult] = useState<LoadResult | null>(null);
  const [attempt, setAttempt] = useState(0);

  useSubscribeToInvalidationState([], () => setAttempt((current) => current + 1));

  useEffect(() => {
    if (
      systemId === undefined ||
      version === undefined ||
      manifest === undefined ||
      script === undefined ||
      pack === undefined
    ) {
      return;
    }
    let active = true;
    const loadKey = pluginKey({ id: systemId, version });
    loadOnce(host, { systemId, version, manifest, script, pack }).then(
      () => active && setResult({ key: loadKey, error: null }),
      (error: unknown) =>
        active && setResult({ key: loadKey, error: error instanceof Error ? error : new Error(String(error)) }),
    );
    return () => {
      active = false;
    };
  }, [host, systemId, version, manifest, script, pack, attempt]);

  if (!source) {
    return { status: RulePluginStatus.None, pluginId: null, error: null };
  }
  if (result?.key !== key) {
    return { status: RulePluginStatus.Loading, pluginId: key, error: null };
  }
  return result.error
    ? { status: RulePluginStatus.Failed, pluginId: key, error: result.error }
    : { status: RulePluginStatus.Ready, pluginId: key, error: null };
}
