import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Dialog, DialogContent } from '@lorewyrm/design-system';
import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import type { ImageGeneratorProps } from '@lorewyrm/shared';

import {
  type AgentImageResult,
  AgentState,
  type AgentsView,
  type AgentView,
  maximumPromptLength,
} from '../../../preload/agent-api';
import { AgentStore } from '../agent/agent-store';
import { agentsView, agentView, fakeApi, renderAgent, testStorage } from '../test/render-agent';
import { StudioImageGenerator } from './studio-image-generator';

const codex = (changes: Partial<AgentView> = {}) =>
  agentView('codex', { state: AgentState.Ready, canMakeImages: true, ...changes });

const viewWith = (agent: AgentView, imageAgentId: AgentsView['imageAgentId'] = null) =>
  agentsView({ agents: [agent], imageAgentId });

async function setUp(view = viewWith(codex(), 'codex'), initialPicture?: ImageGeneratorProps['initialPicture']) {
  const fake = fakeApi(view);
  const store = new AgentStore(fake.api, testStorage);
  store.connect();
  const onAccept = vi.fn<ImageGeneratorProps['onAccept']>();
  const onClose = vi.fn();
  const rendered = renderAgent(
    <Dialog open>
      <DialogContent>
        <StudioImageGenerator
          shape="square"
          initialPrompt="Name: Aria"
          initialPicture={initialPicture}
          onAccept={onAccept}
          onClose={onClose}
        />
      </DialogContent>
    </Dialog>,
    { api: fake.api, store },
  );
  await screen.findByRole('textbox', { name: 'Prompt' });
  await waitFor(() => expect(store.snapshot().view).not.toBeNull());
  return { ...fake, ...rendered, onAccept, onClose, user: userEvent.setup() };
}

const createButton = () => screen.getByRole('button', { name: 'Create picture' });
const prompt = () => screen.getByRole('textbox', { name: 'Prompt' });

function pending() {
  let resolve!: (result: AgentImageResult) => void;
  const promise = new Promise<AgentImageResult>((done) => (resolve = done));
  return { promise, resolve };
}

describe('StudioImageGenerator', () => {
  it.each([
    [codex({ state: AgentState.Missing }), 'it is not installed'],
    [codex({ state: AgentState.TooOld }), 'it is too old'],
    [codex({ state: AgentState.LoggedOut }), 'it is not logged in'],
    [codex({ settings: { id: 'codex', isEnabled: false, files: 'off', hasWeb: false } }), 'it is switched off'],
    [codex({ canWorkWithoutFiles: false }), 'but not on this system'],
    [codex({ state: AgentState.Checking }), 'It is still being checked'],
  ])('names Codex and says why it cannot make pictures (%#)', async (agent, reason) => {
    await setUp(viewWith(agent));

    expect(await screen.findByText(new RegExp(`Codex can make pictures.*${reason}`))).toBeInTheDocument();
    expect(createButton()).toBeDisabled();
  });

  it('drops the explanation as soon as an agent is ready', async () => {
    const { emit } = await setUp(viewWith(codex({ state: AgentState.LoggedOut })));

    act(() => emit({ type: 'agents', view: viewWith(codex(), 'codex') }));

    expect(screen.queryByText(/can make pictures/)).not.toBeInTheDocument();
    expect(createButton()).toBeEnabled();
  });

  it('sends the changed prompt, shows the preview and hands a PNG on accept', async () => {
    const { user, api, onAccept, container } = await setUp();
    expect(api.jobs.makeImage).not.toHaveBeenCalled();

    await user.clear(prompt());
    await user.type(prompt(), 'A ferry guide');
    await user.click(createButton());

    expect(api.jobs.makeImage).toHaveBeenCalledWith({ shape: 'square', prompt: 'A ferry guide' });
    expect(await screen.findByRole('img', { name: 'Generated avatar' })).toHaveAttribute(
      'src',
      'data:image/png;base64,AQ==',
    );
    expect(screen.getByRole('heading', { name: 'Preview' })).toHaveFocus();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('button', { name: 'Accept' }));

    expect(onAccept).toHaveBeenCalledWith(
      {
        file: expect.objectContaining({ name: 'generated-avatar.png', type: 'image/png' }),
        url: 'data:image/png;base64,AQ==',
      },
      'A ferry guide',
    );
  });

  it('runs again with the prompt as it is now and discards without accepting', async () => {
    const { user, api, onAccept, onClose } = await setUp();
    await user.click(createButton());
    await screen.findByRole('img', { name: 'Generated avatar' });

    await user.type(prompt(), ' at night');
    await user.click(screen.getByRole('button', { name: 'Again' }));
    await screen.findByRole('img', { name: 'Generated avatar' });
    await user.click(screen.getByRole('button', { name: 'Discard' }));

    expect(api.jobs.makeImage).toHaveBeenLastCalledWith({ shape: 'square', prompt: 'Name: Aria at night' });
    expect(onClose).toHaveBeenCalled();
    expect(onAccept).not.toHaveBeenCalled();
  });

  it('keeps the last picture when Again fails', async () => {
    const { user, api, onAccept, container } = await setUp();
    await user.click(createButton());
    await screen.findByRole('img', { name: 'Generated avatar' });
    api.jobs.makeImage.mockResolvedValueOnce({ image: null, failure: 'used-up' } as never);

    await user.click(screen.getByRole('button', { name: 'Again' }));

    expect(await screen.findByText(/The quota of your account is used up/)).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Generated avatar' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Preview' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Discard' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Again' })).toBeEnabled();
    await expectNoAxeViolations(container);
    await user.click(screen.getByRole('button', { name: 'Accept' }));
    expect(onAccept).toHaveBeenCalledWith(expect.objectContaining({ url: 'data:image/png;base64,AQ==' }), 'Name: Aria');
  });

  it('brings the last picture back when Again is stopped', async () => {
    const { user, api } = await setUp();
    await user.click(createButton());
    await screen.findByRole('img', { name: 'Generated avatar' });
    const late = pending();
    api.jobs.makeImage.mockReturnValueOnce(late.promise as never);
    await user.click(screen.getByRole('button', { name: 'Again' }));
    expect(screen.queryByRole('img')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Stop' }));
    await act(async () => late.resolve({ image: null, failure: 'cancelled' } as never));

    expect(screen.getByRole('img', { name: 'Generated avatar' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Preview' })).toHaveFocus();
  });

  it('starts in the preview with a picture it gets, and runs nothing', async () => {
    const picture = { file: new File(['x'], 'kept.png', { type: 'image/png' }), url: 'data:image/png;base64,eA==' };
    const { user, api, onAccept } = await setUp(undefined, picture);

    expect(screen.getByRole('img', { name: 'Generated avatar' })).toHaveAttribute('src', picture.url);
    expect(screen.getByRole('heading', { name: 'Preview' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Accept' }));

    expect(onAccept).toHaveBeenCalledWith(picture, 'Name: Aria');
    expect(api.jobs.makeImage).not.toHaveBeenCalled();
  });

  it('stays in work after Stop until the run has answered', async () => {
    const { user, api } = await setUp();
    const late = pending();
    api.jobs.makeImage.mockReturnValueOnce(late.promise as never);
    await user.click(createButton());
    expect(screen.getByText(/The agent is making the picture/)).toBeInTheDocument();
    expect(prompt()).toHaveAttribute('readonly');

    await user.click(screen.getByRole('button', { name: 'Stop' }));

    expect(api.jobs.cancel).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Create picture' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Stop/ })).toBeDisabled();
    await act(async () => late.resolve({ image: null, failure: 'cancelled' } as never));
    expect(createButton()).toBeEnabled();
    expect(prompt()).toHaveValue('Name: Aria');
  });

  it('shows no preview of a picture that arrives after Stop', async () => {
    const { user, api } = await setUp();
    const late = pending();
    api.jobs.makeImage.mockReturnValueOnce(late.promise as never);
    await user.click(createButton());

    await user.click(screen.getByRole('button', { name: 'Stop' }));
    await act(async () => late.resolve({ image: new Uint8Array([1]), failure: null }));

    await waitFor(() => expect(createButton()).toBeEnabled());
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('cancels its open run when it goes away', async () => {
    const { user, api, unmount } = await setUp();
    api.jobs.makeImage.mockReturnValueOnce(pending().promise as never);
    await user.click(createButton());

    unmount();

    expect(api.jobs.cancel).toHaveBeenCalledTimes(1);
  });

  it('cancels nothing when it goes away without an open run', async () => {
    const { user, api, unmount } = await setUp();
    await user.click(createButton());
    await screen.findByRole('img', { name: 'Generated avatar' });

    unmount();

    expect(api.jobs.cancel).not.toHaveBeenCalled();
  });

  it('says why a run failed and keeps the prompt', async () => {
    const { user, api } = await setUp();
    api.jobs.makeImage.mockResolvedValueOnce({ image: null, failure: 'no-image' } as never);

    await user.click(createButton());

    expect(await screen.findByText(/The agent delivered no picture/)).toBeInTheDocument();
    expect(prompt()).toHaveValue('Name: Aria');
    expect(createButton()).toBeEnabled();
  });

  it('refuses a blank and a too long prompt', async () => {
    const { user } = await setUp();

    await user.clear(prompt());
    expect(screen.getByText('Write what the picture should show.')).toBeInTheDocument();
    expect(createButton()).toBeDisabled();

    await user.click(prompt());
    await user.paste('a'.repeat(maximumPromptLength + 2));
    expect(screen.getByText('The prompt is too long. Remove 2 characters.')).toBeInTheDocument();
    expect(createButton()).toBeDisabled();
  });
});
