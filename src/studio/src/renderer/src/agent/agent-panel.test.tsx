import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { StudioCommands } from '../commands/studio-commands';
import { agentSession, agentsView, fakeApi, renderAgent } from '../test/render-agent';
import { AgentPanel } from './agent-panel';
import { AgentToggle } from './agent-toggle';

vi.mock('./terminal-view', () => ({ TerminalView: ({ label }: { label: string }) => <div>{label}</div> }));

const app = (
  <>
    <StudioCommands />
    <AgentToggle />
    <AgentPanel />
  </>
);

beforeEach(() => window.localStorage.setItem('dm-tool-agent-panel-open', 'true'));

describe('AgentPanel', () => {
  it('opens and closes through the button in the header', async () => {
    window.localStorage.clear();
    const user = userEvent.setup();
    renderAgent(app);
    const open = await screen.findByRole('button', { name: 'Open agent' });
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();

    await user.click(open);
    const panel = screen.getByRole('complementary', { name: 'Agent' });
    await user.click(within(panel).getByRole('button', { name: 'Close agent' }));
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
  });

  it('starts a session with the context of the page', async () => {
    const user = userEvent.setup();
    const { api } = renderAgent(app);
    await user.click(await screen.findByRole('button', { name: 'Start session' }));

    expect(api.sessions.start).toHaveBeenCalledWith(
      expect.objectContaining({
        context: expect.objectContaining({ kind: 'campaign', campaignId: 'c1' }),
        locale: 'en',
      }),
    );
    expect(await screen.findByText('Terminal of the session Ember Coast')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Insert into the terminal' }));
    expect(api.sessions.insertContext).toHaveBeenCalledWith('s1', expect.objectContaining({ campaignId: 'c1' }));
  });

  it('leads to the settings when no agent is ready', async () => {
    const { api } = fakeApi(agentsView({ defaultId: null }));
    const { container } = renderAgent(app, { api });

    expect(await screen.findByRole('link', { name: 'Set up an agent' })).toHaveAttribute('href', '/settings/agent');
    expect(screen.queryByRole('button', { name: 'Start session' })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('says why a session did not start', async () => {
    const user = userEvent.setup();
    const { api } = fakeApi();
    api.sessions.start.mockResolvedValue({ session: null, failure: 'needs-mac-os' } as never);
    renderAgent(app, { api });
    await user.click(await screen.findByRole('button', { name: 'Start session' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('only Claude can work without access to your files');
  });

  it('shows running sessions everywhere and ended ones only in their campaign', async () => {
    const sessions = [
      agentSession(),
      agentSession({ id: 's2', title: 'Ended here', isRunning: false }),
      agentSession({ id: 's3', title: 'Ended elsewhere', isRunning: false, campaignId: 'c2' }),
      agentSession({ id: 's4', title: 'Running elsewhere', campaignId: 'c2' }),
    ];
    const user = userEvent.setup();
    const { container, api } = renderAgent(app, { api: fakeApi(undefined, sessions).api });

    await waitFor(() => expect(screen.getAllByRole('tab')).toHaveLength(3));
    expect(screen.queryByRole('tab', { name: /Ended elsewhere/ })).not.toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('tab', { name: /Ended here/ }));
    await user.click(screen.getByRole('button', { name: 'Resume' }));
    expect(api.sessions.resume).toHaveBeenCalledWith('s2', expect.anything(), 'en');
  });

  it('says what a running session may do', async () => {
    const session = agentSession({ access: { files: 'read', hasWeb: true }, run: 2 });
    renderAgent(app, { api: fakeApi(undefined, [session]).api });

    expect(await screen.findByText('Web, reads files. F6 leaves the terminal.')).toBeInTheDocument();
  });

  it('removes a session at once and offers to undo it', async () => {
    const user = userEvent.setup();
    const { api } = renderAgent(app, { api: fakeApi(undefined, [agentSession()]).api });
    await user.click(await screen.findByRole('button', { name: 'Remove session' }));
    await user.click(await screen.findByRole('button', { name: 'Undo' }));

    expect(api.sessions.remove).toHaveBeenCalledWith('s1');
    expect(api.sessions.restore).toHaveBeenCalledWith('s1');
  });

  it('runs the jobs that fit the page and shows the result', async () => {
    const user = userEvent.setup();
    const { api, container } = renderAgent(app, { path: '/campaigns/c1/articles/a1' });
    expect(await screen.findByRole('button', { name: 'Check style' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Draft session log' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Summarise' }));

    expect(api.jobs.run).toHaveBeenCalledWith(expect.objectContaining({ kind: 'summary' }));
    expect((await screen.findByText('Done')).tagName).toBe('STRONG');
    expect(screen.getByRole('button', { name: 'Copy' })).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('follows the events of the main process', async () => {
    const { api, emit } = fakeApi();
    renderAgent(app, { api });
    await screen.findByRole('button', { name: 'Start session' });
    act(() => emit({ type: 'sessions', sessions: [agentSession({ title: 'From outside' })] }));

    expect(screen.getByRole('tab', { name: /From outside/ })).toBeInTheDocument();
  });
});
