import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { PluginHost } from './plugin-host';
import { PluginHostProvider } from './plugin-host-context';
import { type RulePluginSource, RulePluginStatus, useRulePluginBundle } from './use-rule-plugin-bundle';

function fakeHost(load: PluginHost['load'] = vi.fn(() => Promise.resolve())): PluginHost {
  return {
    load,
    deriveStats: vi.fn(),
    resolveRoll: vi.fn(),
    validateChoices: vi.fn(),
    describeRolls: vi.fn(),
    difficulty: vi.fn(),
    options: vi.fn(),
    validateStep: vi.fn(),
    dispose: vi.fn(),
  };
}

function source(version: string, overrides: Partial<RulePluginSource> = {}): RulePluginSource {
  return {
    systemId: 'demo',
    version,
    manifest: JSON.stringify({ id: 'demo', version, api: '1.0' }),
    script: 'definePlugin({});',
    pack: JSON.stringify({ entries: [] }),
    ...overrides,
  };
}

function wrapperFor(host: PluginHost) {
  return ({ children }: { children: ReactNode }) => (
    <PluginHostProvider createPluginHost={() => host}>{children}</PluginHostProvider>
  );
}

describe('useRulePluginBundle', () => {
  it('reports no plugin when the campaign has none', () => {
    const host = fakeHost();

    const { result } = renderHook(() => useRulePluginBundle(null), { wrapper: wrapperFor(host) });

    expect(result.current).toEqual({ status: RulePluginStatus.None, pluginId: null, error: null });
    expect(host.load).not.toHaveBeenCalled();
  });

  it('loads the bundle into the plugin host and reports ready', async () => {
    const host = fakeHost();

    const { result } = renderHook(() => useRulePluginBundle(source('1.0.0')), { wrapper: wrapperFor(host) });

    expect(result.current.status).toBe(RulePluginStatus.Loading);
    await waitFor(() => expect(result.current.status).toBe(RulePluginStatus.Ready));
    expect(result.current.pluginId).toBe('demo@1.0.0');
    expect(host.load).toHaveBeenCalledWith({
      manifest: { id: 'demo', version: '1.0.0', api: '1.0' },
      script: 'definePlugin({});',
      pack: { entries: [] },
    });
  });

  it('loads a plugin version only once per host', async () => {
    const host = fakeHost();
    const wrapper = wrapperFor(host);

    const first = renderHook(() => useRulePluginBundle(source('1.0.0')), { wrapper });
    await waitFor(() => expect(first.result.current.status).toBe(RulePluginStatus.Ready));
    const { result, rerender } = renderHook(({ value }) => useRulePluginBundle(value), {
      wrapper,
      initialProps: { value: source('1.0.0') },
    });
    await waitFor(() => expect(result.current.status).toBe(RulePluginStatus.Ready));
    rerender({ value: source('1.0.0') });

    expect(host.load).toHaveBeenCalledTimes(1);
  });

  it('loads the new bundle when the plugin version changes', async () => {
    const host = fakeHost();
    const { result, rerender } = renderHook(({ value }) => useRulePluginBundle(value), {
      wrapper: wrapperFor(host),
      initialProps: { value: source('1.0.0') },
    });
    await waitFor(() => expect(result.current.status).toBe(RulePluginStatus.Ready));

    expect(result.current.pluginId).toBe('demo@1.0.0');

    rerender({ value: source('2.0.0') });

    expect(result.current.status).toBe(RulePluginStatus.Loading);
    await waitFor(() => expect(result.current.status).toBe(RulePluginStatus.Ready));
    expect(result.current.pluginId).toBe('demo@2.0.0');
    expect(host.load).toHaveBeenCalledTimes(2);

    rerender({ value: source('1.0.0') });

    await waitFor(() => expect(result.current.status).toBe(RulePluginStatus.Ready));
    expect(result.current.pluginId).toBe('demo@1.0.0');
    expect(host.load).toHaveBeenCalledTimes(2);
  });

  it('reports a failed load and retries it on the next mount', async () => {
    const load = vi.fn<PluginHost['load']>().mockRejectedValueOnce(new Error('unsupported api')).mockResolvedValue();
    const host = fakeHost(load);
    const wrapper = wrapperFor(host);

    const failing = renderHook(() => useRulePluginBundle(source('2.0.0')), { wrapper });
    await waitFor(() => expect(failing.result.current.status).toBe(RulePluginStatus.Failed));
    expect(failing.result.current.error?.message).toBe('unsupported api');
    failing.unmount();

    const retry = renderHook(() => useRulePluginBundle(source('2.0.0')), { wrapper });
    await waitFor(() => expect(retry.result.current.status).toBe(RulePluginStatus.Ready));
  });

  it('reports a pack that is not valid JSON as failed', async () => {
    const host = fakeHost();

    const { result } = renderHook(() => useRulePluginBundle(source('1.0.0', { systemId: 'broken', pack: '{' })), {
      wrapper: wrapperFor(host),
    });

    await waitFor(() => expect(result.current.status).toBe(RulePluginStatus.Failed));
    expect(host.load).not.toHaveBeenCalled();
  });
});
