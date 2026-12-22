import { act, screen, waitFor } from '@testing-library/react';
import { useMemo } from 'react';
import { describe, expect, it, vi } from 'vitest';

import {
  type AppCommand,
  AppCommandEffect,
  AppCommandSection,
  noParameters,
  useRegisterAppCommands,
} from '@lorewyrm/shared';

import type {
  AppControlAction,
  AppControlAnswer,
  AppControlRequest,
  StudioAppControlApi,
} from '../../../preload/app-control-api';
import { renderAgent } from '../test/render-agent';
import { AppControl } from './app-control';

function setUp() {
  const listeners = new Set<(request: AppControlRequest) => void>();
  const answer = vi.fn<(answer: AppControlAnswer) => void>();
  const api: StudioAppControlApi = {
    onRequest: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    answer,
  };
  const run = vi.fn();

  function Commands() {
    const commands = useMemo((): AppCommand[] => {
      const command = (id: string, overrides: Partial<AppCommand> = {}) => ({
        id,
        title: `Title of ${id}`,
        section: AppCommandSection.GoTo,
        effect: AppCommandEffect.Show,
        parameters: noParameters,
        isAvailable: true,
        run,
        ...overrides,
      });
      return [
        command('open'),
        command('next', { effect: AppCommandEffect.Play }),
        command('create', { effect: AppCommandEffect.Change }),
        command('ask', { section: AppCommandSection.Agent }),
      ];
    }, []);
    useRegisterAppCommands(commands);
    return null;
  }

  const app = renderAgent(
    <>
      <Commands />
      <AppControl api={api} />
    </>,
  );
  let count = 0;
  const request = async (action: AppControlAction) => {
    const id = `r${(count += 1)}`;
    await waitFor(() => expect(listeners.size).toBe(1));
    act(() => listeners.forEach((listener) => listener({ id, sessionId: 's1', action })));
    await waitFor(() => expect(answer).toHaveBeenCalledWith(expect.objectContaining({ id })));
    return answer.mock.calls.map(([value]) => value).find((value) => value.id === id)!;
  };
  return { ...app, request, run, listeners };
}

describe('AppControl', () => {
  it('reports the view and offers only what the agent may do, also without control', async () => {
    const { request } = setUp();

    await expect(request({ kind: 'view' })).resolves.toMatchObject({
      result: { kind: 'campaign', campaignId: 'c1', openEntry: null, hasUnsavedInput: false },
    });
    await expect(request({ kind: 'list' })).resolves.toMatchObject({ result: [{ id: 'open' }, { id: 'next' }] });
    await expect(request({ kind: 'search', text: 'x' })).resolves.toMatchObject({
      result: { hits: [], hasFailed: false },
    });
  });

  it('runs a command only for the session that steers, and shows it', async () => {
    const { request, run, store } = setUp();
    const open: AppControlAction = { kind: 'run', commandId: 'open', parameters: {} };
    await expect(request(open)).resolves.toMatchObject({ error: expect.stringContaining('took over') });
    expect(run).not.toHaveBeenCalled();

    act(() => store.steering.grant('s1'));
    await expect(request(open)).resolves.toMatchObject({ result: { campaignId: 'c1' }, error: null });
    expect(run).toHaveBeenCalledExactlyOnceWith({}, 'agent');
    expect(screen.getByRole('status')).toHaveTextContent('Agent: Title of open');

    act(() => store.steering.takeOver());
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it.each(['create', 'ask'])('refuses %s', async (commandId) => {
    const { request, run, store } = setUp();
    act(() => store.steering.grant('s1'));

    await expect(request({ kind: 'run', commandId, parameters: {} })).resolves.toMatchObject({
      error: expect.stringContaining('only for the person'),
    });
    expect(run).not.toHaveBeenCalled();
  });

  it('stops answering when the app closes', async () => {
    const { unmount, listeners } = setUp();
    await waitFor(() => expect(listeners.size).toBe(1));
    unmount();

    expect(listeners.size).toBe(0);
  });
});
