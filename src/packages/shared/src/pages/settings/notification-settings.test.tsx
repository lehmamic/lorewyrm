import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { renderApp } from '../../test/render-app';
import { notificationStorageKey } from './use-notification-preferences';

describe('NotificationSettings', () => {
  it('stores the toggles on this device', async () => {
    const user = userEvent.setup();
    renderApp({ path: '/settings/notifications' });

    const whatsApp = await screen.findByRole('switch', { name: 'WhatsApp group' });
    expect(whatsApp).not.toBeChecked();
    expect(screen.getByRole('switch', { name: 'Email summary' })).toBeChecked();

    await user.click(whatsApp);
    await user.click(screen.getByRole('switch', { name: 'Email summary' }));

    expect(JSON.parse(window.localStorage.getItem(notificationStorageKey) ?? '{}')).toEqual({
      sessionSummaryEmail: false,
      whatsAppGroup: true,
    });
  });

  it('reads stored toggles', async () => {
    window.localStorage.setItem(notificationStorageKey, JSON.stringify({ whatsAppGroup: true }));
    renderApp({ path: '/settings/notifications' });

    expect(await screen.findByRole('switch', { name: 'WhatsApp group' })).toBeChecked();
  });
});
