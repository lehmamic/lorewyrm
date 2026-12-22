import { act, createEvent, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { agentSession, fakeApi, renderAgent } from '../test/render-agent';
import { TerminalView } from './terminal-view';

const cursorQuery = '\u001b[6n';
const view = (run = 1) => <TerminalView session={agentSession({ run })} label="Terminal" onLeave={() => undefined} />;

describe('TerminalView', () => {
  it('answers a query of the program once, also when the output is shown again', async () => {
    const { api, emit } = fakeApi();
    api.sessions.output.mockResolvedValue({ data: cursorQuery, end: 4 });
    const { store, unmount } = renderAgent(view(), { api });
    await waitFor(() => expect(api.sessions.write).toHaveBeenCalledExactlyOnceWith('s1', '\u001b[1;1R'));
    await waitFor(() => expect(store.shownEnd({ id: 's1', run: 1 })).toBe(4));
    unmount();

    renderAgent(view(), { api, store });
    store.connect();
    await waitFor(() => expect(api.sessions.output).toHaveBeenCalledTimes(2));
    act(() => emit({ type: 'output', sessionId: 's1', output: { data: `ab${cursorQuery}`, end: 10 } }));
    await waitFor(() => expect(store.shownEnd({ id: 's1', run: 1 })).toBe(10));

    expect(api.sessions.write.mock.calls).toEqual([
      ['s1', '\u001b[1;1R'],
      ['s1', '\u001b[1;3R'],
    ]);
  });

  it('answers again in a new run', async () => {
    const { api } = fakeApi();
    api.sessions.output.mockResolvedValue({ data: cursorQuery, end: 4 });
    const { store } = renderAgent(view(2), { api });
    store.markShown({ id: 's1', run: 1 }, 4);

    await waitFor(() => expect(api.sessions.write).toHaveBeenCalledOnce());
  });

  it('keeps Ctrl+R for the history search of the shell', async () => {
    const { api } = fakeApi();
    renderAgent(view(), { api });
    const onWindowKeyDown = vi.fn();
    window.addEventListener('keydown', onWindowKeyDown);
    const input = await screen.findByRole('textbox', { name: 'Terminal' });
    const event = createEvent.keyDown(input, { key: 'r', code: 'KeyR', keyCode: 82, ctrlKey: true });

    fireEvent(input, event);
    window.removeEventListener('keydown', onWindowKeyDown);

    await waitFor(() => expect(api.sessions.write).toHaveBeenCalledWith('s1', '\u0012'));
    expect(onWindowKeyDown).not.toHaveBeenCalled();
  });
});
