import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { viewport } from '@lorewyrm/design-system';
import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import { type AppCommands, type SideTool, useAppCommands } from '@lorewyrm/shared';
import { SideToolPanel, SideToolRail } from '@lorewyrm/shared/testing';

import { AppControl } from '../app-control/app-control';
import { SteeringStore } from '../app-control/steering-store';
import { StudioCommands } from '../commands/studio-commands';
import { agentSession, fakeApi, renderAgent } from '../test/render-agent';
import { agentSideTool } from './agent-side-tool';

const diceTool: SideTool = {
  id: 'dice',
  icon: <svg aria-hidden />,
  title: { id: 'Dice', message: 'Dice' },
  Content: () => <button type="button">Roll</button>,
};
const sideTools = [diceTool, agentSideTool];

afterEach(() => vi.restoreAllMocks());

function useScreen(...queries: string[]) {
  const real = window.matchMedia.bind(window);
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) => ({ ...real(query), matches: queries.includes(query) }) as MediaQueryList,
  );
}

function setUp({ sessions = [agentSession()], path = '/campaigns/c1' } = {}) {
  const fake = fakeApi(undefined, sessions);
  fake.api.sessions.output.mockResolvedValue({ data: 'The gate is open.', end: 17 });
  const commands: { current: AppCommands | null } = { current: null };
  const appControl = { onRequest: () => () => undefined, answer: () => undefined };

  function Commands() {
    commands.current = useAppCommands();
    return null;
  }

  const app = renderAgent(
    <>
      <StudioCommands />
      <AppControl api={appControl} />
      <Commands />
      <a href="#elsewhere">Elsewhere</a>
      <SideToolPanel />
      <SideToolRail />
    </>,
    { api: fake.api, sideTools, path },
  );
  const run = (id: string, parameters: Record<string, string> = {}) =>
    act(() => commands.current!.execute(id, parameters));

  return { ...app, run, user: userEvent.setup() };
}

const railButton = async (name: string) =>
  within(await screen.findByRole('navigation', { name: 'Tools' })).getByRole('button', { name });
const findPanel = () => screen.findByRole('complementary', { name: 'Tool: Agent' });
const findTerminal = () => screen.findByRole('textbox', { name: 'Terminal of the session Ember Coast' });
const terminalText = () => document.querySelector('.xterm-rows')?.textContent;

async function openAgent(app: ReturnType<typeof setUp>) {
  await app.user.click(await railButton('Agent'));
  return findTerminal();
}

describe('agent tool', () => {
  it('opens and closes from the rail', async () => {
    const app = setUp();
    await openAgent(app);
    const panel = await findPanel();
    expect(within(panel).getByRole('heading', { level: 2, name: 'Agent' })).toBeInTheDocument();
    await expectNoAxeViolations(app.container);

    await app.user.click(await railButton('Agent'));
    await waitFor(() => expect(screen.queryByRole('complementary')).not.toBeInTheDocument());
  });

  it.each([
    ['agent.open', {}],
    ['agent.ask', { prompt: 'What next?' }],
    ['agent.summary', {}],
  ])('opens with the command %s', async (id, parameters) => {
    const app = setUp({ path: '/campaigns/c1/articles/a1' });
    await waitFor(() => expect(app.store.snapshot().view).not.toBeNull());

    await app.run(id, parameters);

    expect(await findPanel()).toBeInTheDocument();
  });

  it('keeps the session and its output when the tool is switched or closed', async () => {
    const app = setUp();
    await openAgent(app);
    await waitFor(() => expect(terminalText()).toContain('The gate is open.'));

    await app.user.click(await railButton('Dice'));
    await app.user.click(await railButton('Agent'));
    expect(await findTerminal()).toHaveFocus();
    expect(terminalText()).toContain('The gate is open.');

    await app.user.click(await railButton('Agent'));
    await waitFor(() => expect(screen.queryByRole('complementary')).not.toBeInTheDocument());
    await app.user.click(await railButton('Agent'));
    await findTerminal();

    await waitFor(() => expect(terminalText()).toContain('The gate is open.'));
    expect(app.api.sessions.close).not.toHaveBeenCalled();
  });

  it.each([
    ['docked', []],
    ['as a sheet', [viewport.belowLaptop, viewport.phone]],
  ])('gives Escape to the program in the terminal, %s', async (_, queries) => {
    useScreen(...queries);
    const app = setUp();
    await waitFor(() => expect(app.store.snapshot().view).not.toBeNull());
    await app.run('agent.open');
    const terminal = await findTerminal();
    await waitFor(() => expect(terminal).toHaveFocus());

    fireEvent.keyDown(terminal, { key: 'Escape', code: 'Escape', keyCode: 27 });

    await waitFor(() => expect(app.api.sessions.write).toHaveBeenCalledWith('s1', '\u001b'));
    expect(terminal).toBeInTheDocument();
    expect(app.router.state.location.search).toBe('?tool=agent');
  });

  it('leaves the terminal with F6 for the tab of the session, where Escape closes the panel', async () => {
    const app = setUp();
    const terminal = await openAgent(app);

    fireEvent.keyDown(terminal, { key: 'F6', code: 'F6', keyCode: 117 });
    expect(screen.getByRole('tab', { name: /Ember Coast/ })).toHaveFocus();
    await app.user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('complementary')).not.toBeInTheDocument());
  });

  it('keeps the focus where it is when another campaign opens', async () => {
    const app = setUp();
    await openAgent(app);
    const link = screen.getByRole('link', { name: 'Elsewhere' });
    act(() => link.focus());

    await act(() => app.router.navigate('/campaigns/c2'));

    await waitFor(() => expect(app.router.state.location.search).toBe('?tool=agent'));
    expect(screen.getByRole('link', { name: 'Elsewhere' })).toHaveFocus();
  });

  it('leaves the focus on the page when Back shows the agent again', async () => {
    const app = setUp();
    await openAgent(app);
    await app.user.click(await railButton('Agent'));
    await waitFor(() => expect(screen.queryByRole('complementary')).not.toBeInTheDocument());
    const link = screen.getByRole('link', { name: 'Elsewhere' });
    act(() => link.focus());

    await act(() => app.router.navigate(-1));

    await findTerminal();
    expect(screen.getByRole('link', { name: 'Elsewhere' })).toHaveFocus();
  });

  it('lets the person work in the agent tool without taking the control back', async () => {
    const watch = vi.spyOn(SteeringStore.prototype, 'watch');
    const app = setUp();
    await openAgent(app);
    const isAgentPanel = watch.mock.calls[0]![1];
    const click = (target: Element) =>
      act(() => app.store.steering.inputInApp({ type: 'pointerdown', target, isTrusted: true }, isAgentPanel));
    act(() => app.store.steering.grant('s1'));

    click(screen.getByRole('tab', { name: /Ember Coast/ }));
    click(screen.getByRole('separator', { name: 'Width of the tool panel' }));
    expect(app.store.steering.snapshot().sessionId).toBe('s1');

    await app.user.click(await railButton('Dice'));
    click(await railButton('Agent'));
    expect(app.store.steering.snapshot().sessionId).toBe('s1');
    click(screen.getByRole('button', { name: 'Roll' }));
    expect(app.store.steering.snapshot().sessionId).toBeNull();
  });
});
