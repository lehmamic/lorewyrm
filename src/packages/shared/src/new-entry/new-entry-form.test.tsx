import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import type { Platform } from '../platform/platform';
import { campaignFixture, createFixtureApi } from '../test/api-fixtures';
import { deferred } from '../test/deferred';
import { renderApp } from '../test/render-app';
import { createSessionMutations } from '../test/session-api';
import { createTestPlatform } from '../test/test-platform';

const list = '/campaigns/campaign-1/sessions';

type OpenOptions = { platform?: Partial<Platform>; path?: string; creation?: Promise<void> };

async function open({ platform, path = `${list}/new`, creation }: OpenOptions = {}) {
  const campaign = campaignFixture();
  const { calls, failures, onMutation } = createSessionMutations(campaign);
  const app = renderApp({
    path: '/campaigns/campaign-1',
    platform: { ...createTestPlatform(), ...platform },
    fetchGraphQL: createFixtureApi({
      campaigns: [campaign],
      onMutation: async (name, variables) => {
        await creation;
        return onMutation(name, variables);
      },
    }),
  });
  await screen.findByRole('heading', { level: 1 });
  await act(() => app.router.navigate(path));
  const form = await screen.findByRole('form', { name: 'New session' });
  const title = within(form).getByRole('textbox', { name: /^Title/ });

  return { ...app, calls, failures, form, title, user: userEvent.setup() };
}

const findQuestion = () => screen.findByRole('alertdialog', { name: 'Discard your input?' });

function closesWithoutQuestion() {
  const event = new Event('beforeunload', { cancelable: true });
  return window.dispatchEvent(event);
}

describe('NewEntryForm', () => {
  it('asks before Cancel discards input and stays with the text', async () => {
    const { user, form, title, router, calls } = await open();
    await user.type(title, ' at sea');

    await user.click(within(form).getByRole('button', { name: 'Cancel' }));
    const question = await findQuestion();
    await expectNoAxeViolations(question);
    await user.click(within(question).getByRole('button', { name: 'Keep editing' }));

    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe(`${list}/new`);
    expect(title).toHaveValue('Session 1 at sea');
    await waitFor(() => expect(within(form).getByRole('button', { name: 'Cancel' })).toHaveFocus());

    await user.click(within(form).getByRole('button', { name: 'Cancel' }));
    await user.click(within(await findQuestion()).getByRole('button', { name: 'Discard' }));

    await waitFor(() => expect(router.state.location.pathname).toBe(list));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(calls).toEqual([]);
  });

  it('asks on the way back and leaves on Discard', async () => {
    const { user, title, router } = await open();
    await user.type(title, ' at sea');

    await act(() => router.navigate(-1));
    await user.click(within(await findQuestion()).getByRole('button', { name: 'Discard' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/campaigns/campaign-1'));
  });

  it('leaves at once without input', async () => {
    const { router } = await open();

    expect(closesWithoutQuestion()).toBe(true);
    await act(() => router.navigate(-1));

    expect(router.state.location.pathname).toBe('/campaigns/campaign-1');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('stays quiet while only the tool beside the form changes', async () => {
    const { user, title, router } = await open();
    await user.type(title, ' at sea');

    await act(() => router.navigate(`${list}/new?tool=details`));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(title).toHaveValue('Session 1 at sea');
  });

  it('asks before another start of the form replaces the input', async () => {
    const { user, title, router } = await open();
    await user.type(title, ' at sea');

    await act(() => router.navigate(`${list}/new?date=none`));
    await user.click(within(await findQuestion()).getByRole('button', { name: 'Discard' }));

    await waitFor(() => expect(screen.getByRole('textbox', { name: /^Title/ })).toHaveValue('Session 1'));
    expect(router.state.location.search).toBe('?date=none');
  });

  it('opens the new entry without a question and does not come back to the form', async () => {
    const { user, form, title, router } = await open();
    await user.type(title, ' at sea');

    await user.click(within(form).getByRole('button', { name: 'Create' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Session 1 at sea' })).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe('/campaigns/campaign-1');
  });

  it('offers no Cancel while the entry is being created', async () => {
    const creation = deferred<void>();
    const { user, form, router } = await open({ creation: creation.promise });

    await user.click(within(form).getByRole('button', { name: 'Create' }));
    expect(within(form).getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await act(async () => {
      creation.resolve();
      await creation.promise;
    });

    await waitFor(() => expect(router.state.location.pathname).toBe(`${list}/session-1`));
  });

  it('keeps the input when creating fails', async () => {
    const { user, form, title, failures } = await open();
    failures.set('createSession', 'The title is too long.');
    await user.type(title, ' at sea');

    await user.click(within(form).getByRole('button', { name: 'Create' }));

    expect(await screen.findByText('The title is too long.')).toBeInTheDocument();
    expect(title).toHaveValue('Session 1 at sea');
    expect(closesWithoutQuestion()).toBe(false);
  });

  it('never keeps a window open that could not ask', async () => {
    const { user, title } = await open({ platform: { asksBeforeClosing: false } });
    await user.type(title, ' at sea');

    expect(closesWithoutQuestion()).toBe(true);
  });
});
