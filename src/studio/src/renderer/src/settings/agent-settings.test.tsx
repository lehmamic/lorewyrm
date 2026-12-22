import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@dm-tool/design-system/testing';

import type { AgentsView, SetupJob } from '../../../preload/agent-api';
import { StudioCommands } from '../commands/studio-commands';
import { agentsView, agentView, fakeApi, readyClaude, renderAgent } from '../test/render-agent';
import { moved } from './agent-list';
import { AgentSettings } from './agent-settings';

async function renderSettings(changes: Partial<AgentsView> = {}, path?: string) {
  const { api } = fakeApi(agentsView(changes));
  const result = renderAgent(
    <>
      <StudioCommands />
      <AgentSettings />
    </>,
    { api, path },
  );
  await screen.findByRole('list', { name: 'Agents in the order they are used' });
  return { ...result, api, user: userEvent.setup() };
}

const job = (changes: Partial<SetupJob>): SetupJob => ({
  kind: 'install',
  agentId: 'codex',
  isRunning: true,
  output: '',
  hasLoginPage: false,
  isCodeWanted: false,
  ...changes,
});

describe('AgentSettings', () => {
  it('shows the agent in use with version, path and account', async () => {
    const { container } = await renderSettings();

    expect(screen.getByRole('button', { name: /Claude.*In use/ })).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText('Version 2.1.353')).toBeInTheDocument();
    expect(screen.getByText('Found at /opt/claude')).toBeInTheDocument();
    expect(screen.getByText('mira@example.com')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('restores the selected agent from the URL and goes back', async () => {
    const { user, router } = await renderSettings({}, '/settings/agent?agent=codex');
    expect(screen.getByRole('button', { name: /^Codex/ })).toHaveAttribute('aria-current', 'true');

    await user.click(screen.getByRole('button', { name: /Claude.*In use/ }));
    expect(router.state.location.search).toBe('');
    await act(() => router.navigate(-1));

    expect(screen.getByRole('button', { name: /^Codex/ })).toHaveAttribute('aria-current', 'true');
  });

  it('shows the agent in use for an unknown one', async () => {
    await renderSettings({}, '/settings/agent?agent=nothing');

    expect(screen.getByRole('button', { name: /Claude.*In use/ })).toHaveAttribute('aria-current', 'true');
  });

  it('keeps the selected agent in the URL when the settings are saved', async () => {
    const { user, router } = await renderSettings();

    await user.click(screen.getByRole('button', { name: 'Move Codex up' }));

    expect(router.state.location.search).toBe('?agent=claude');
  });

  it('installs only after a confirmation that names the source', async () => {
    const { api, user, container } = await renderSettings();
    await user.click(screen.getByRole('button', { name: /^Codex/ }));
    await user.click(screen.getByRole('button', { name: 'Install' }));

    const question = screen.getByRole('group', { name: 'Install Codex' });
    expect(question).toHaveTextContent('example.com');
    expect(api.install).not.toHaveBeenCalled();
    await expectNoAxeViolations(container);
    await user.click(within(question).getByRole('button', { name: 'Download and install' }));
    expect(api.install).toHaveBeenCalledExactlyOnceWith('codex');
  });

  it('changes order, use and model', async () => {
    const { api, user } = await renderSettings();
    await user.click(screen.getByRole('button', { name: 'Move Codex up' }));
    expect(api.saveSettings).toHaveBeenLastCalledWith([
      { id: 'codex', isEnabled: true },
      { id: 'claude', isEnabled: true },
      { id: 'antigravity', isEnabled: true },
    ]);

    await user.click(screen.getByRole('switch', { name: 'Use Claude' }));
    expect(api.saveSettings).toHaveBeenLastCalledWith(expect.arrayContaining([{ id: 'claude', isEnabled: false }]));

    await user.click(screen.getByRole('combobox', { name: 'Model' }));
    await user.click(await screen.findByRole('option', { name: 'Other model' }));
    await user.type(screen.getByRole('textbox', { name: 'Name of the model' }), '--bad');
    await user.click(screen.getByRole('button', { name: 'Use' }));
    expect(await screen.findByText('This is not a model name.')).toBeInTheDocument();
    await user.clear(screen.getByRole('textbox', { name: 'Name of the model' }));
    await user.type(screen.getByRole('textbox', { name: 'Name of the model' }), 'opus-5');
    await user.click(screen.getByRole('button', { name: 'Use' }));
    expect(api.saveSettings).toHaveBeenLastCalledWith(
      expect.arrayContaining([{ id: 'claude', isEnabled: true, model: 'opus-5' }]),
    );
  });

  it('tests the connection and measures it', async () => {
    const { api, user } = await renderSettings();
    await user.click(screen.getByRole('button', { name: 'Test' }));

    expect(api.test).toHaveBeenCalledWith('claude');
    expect(await screen.findByText('Claude Code answered after 1.5 seconds.')).toBeInTheDocument();
  });

  it('passes the code of the login page on', async () => {
    const { api, user } = await renderSettings({
      agents: [agentView('antigravity', { state: 'logged-out' })],
      defaultId: null,
      job: job({ kind: 'login', agentId: 'antigravity', hasLoginPage: true, isCodeWanted: true }),
    });
    api.sendLoginCode.mockResolvedValueOnce(false);
    await user.click(screen.getByRole('button', { name: 'Open the login page' }));
    expect(api.openLoginPage).toHaveBeenCalledOnce();

    await user.type(screen.getByRole('textbox', { name: 'Code from the login page' }), 'abc');
    await user.click(screen.getByRole('button', { name: 'Send' }));
    expect(await screen.findByText('This does not look like a login code.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Code from the login page' })).toHaveValue(''));
  });

  it('shows why an installation failed, with its output', async () => {
    await renderSettings({
      agents: [agentView('codex')],
      defaultId: null,
      job: job({ isRunning: false, error: 'install-failed', output: 'curl: (6) Could not resolve host' }),
    });

    expect(screen.getByRole('alert')).toHaveTextContent('The installer stopped with an error.');
    expect(screen.getByRole('group', { name: 'Output' })).toHaveTextContent('Could not resolve host');
  });

  it('names the limit of an agent that cannot be kept away from files', async () => {
    await renderSettings({ agents: [{ ...readyClaude, canWorkWithoutFiles: false }] });

    expect(screen.getByText('Only for campaigns you lead')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Test' })).not.toBeInTheDocument();
  });

  it('sends a program of Homebrew to the terminal', async () => {
    await renderSettings({
      agents: [agentView('codex', { state: 'too-old', version: '0.1.0', canUpdateInApp: false })],
      defaultId: null,
    });

    expect(screen.queryByRole('button', { name: 'Update' })).not.toBeInTheDocument();
    expect(screen.getByText('codex update')).toBeInTheDocument();
  });
});

describe('moved', () => {
  it('moves one item and keeps the rest in order', () => {
    expect(moved(['a', 'b', 'c'], 2, 0)).toEqual(['c', 'a', 'b']);
    expect(moved(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
  });
});
