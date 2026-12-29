import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { createFixtureApi } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

function openSettings(mutedMails: string[] = []) {
  const server = { mutedMails, saved: [] as string[][], failing: new Set<string>(), isDown: false };
  const fetchGraphQL = createFixtureApi({
    onQuery: (name) => {
      if (name !== 'notificationSettingsQuery') {
        return {};
      }
      if (server.isDown) {
        throw new Error('offline');
      }
      return { myPreferences: { __typename: 'UserPreferences', mutedMails: server.mutedMails } };
    },
    onMutation: (_, variables) => {
      const next = (variables.input as { mutedMails: string[] }).mutedMails;
      if (next.some((kind) => server.failing.has(kind))) {
        throw new Error('offline');
      }
      server.mutedMails = next;
      server.saved.push(next);
      return {
        updateMyPreferences: {
          preferences: {
            __typename: 'UserPreferences',
            theme: null,
            locale: null,
            studioHintDismissed: null,
            measurementSystem: null,
            paperFormat: null,
            mutedMails: next,
          },
          errors: null,
        },
      };
    },
  });

  return { ...renderApp({ path: '/settings/notifications', fetchGraphQL }), server, user: userEvent.setup() };
}

const mailSwitch = (name: string) => screen.findByRole('switch', { name });

describe('NotificationSettings', () => {
  it('has a switch for every kind of mail, on unless it is muted', async () => {
    openSettings(['SESSION_MOVED']);

    expect(await mailSwitch('New sessions')).toBeChecked();
    expect(await mailSwitch('Date polls')).toBeChecked();
    expect(await mailSwitch('Fixed dates')).toBeChecked();
    expect(await mailSwitch('Moved sessions')).not.toBeChecked();
    expect(await mailSwitch('Cancelled sessions')).toBeChecked();
    await expectNoAxeViolations(screen.getByRole('main'));
  });

  it('saves quick changes one after the other and keeps kinds it does not know', async () => {
    const { user, server } = openSettings(['SOMETHING_LATER', 'SESSION_MOVED']);

    await user.click(await mailSwitch('Date polls'));
    expect(await mailSwitch('Date polls')).not.toBeChecked();
    await user.click(await mailSwitch('Moved sessions'));

    await waitFor(() =>
      expect(server.saved).toEqual([
        ['SOMETHING_LATER', 'SESSION_MOVED', 'POLL_OPENED'],
        ['SOMETHING_LATER', 'POLL_OPENED'],
      ]),
    );
    expect(await mailSwitch('Date polls')).not.toBeChecked();
    expect(await mailSwitch('Moved sessions')).toBeChecked();
  });

  it('rolls back only the switch that could not be saved', async () => {
    const { user, server } = openSettings();
    server.failing.add('POLL_OPENED');

    await user.click(await mailSwitch('Date polls'));
    await user.click(await mailSwitch('Fixed dates'));

    expect(await screen.findByText('That did not work')).toBeInTheDocument();
    await waitFor(async () => expect(await mailSwitch('Date polls')).toBeChecked());
    expect(await mailSwitch('Fixed dates')).not.toBeChecked();
    expect(server.mutedMails).toEqual(['DATE_FIXED']);
  });

  it('says that the choice could not be loaded and tries again', async () => {
    const { user, server } = openSettings();
    await mailSwitch('Date polls');
    server.isDown = true;
    await user.click(screen.getByRole('link', { name: 'Profile' }));
    await user.click(screen.getByRole('link', { name: 'Notifications' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('could not be loaded');

    server.isDown = false;
    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await mailSwitch('Date polls')).toBeChecked();
  });
});
