import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { renderApp } from '../../test/render-app';

describe('SettingsPage', () => {
  it('shows the profile from the login', async () => {
    renderApp({ path: '/settings/profile' });

    const profile = await screen.findByRole('region', { name: 'Profile' });
    expect(profile).toHaveTextContent('Mira Stone');
    expect(profile).toHaveTextContent('mira@example.com');
  });

  it('lists the sections of both apps', async () => {
    renderApp({ path: '/settings/profile' });

    const navigation = await screen.findByRole('navigation', { name: 'Settings sections' });
    expect(navigation).toHaveTextContent(/Profile.*Appearance.*Notifications.*Account/);
  });

  it('has no axe violations', async () => {
    const { container } = renderApp({ path: '/settings/profile' });

    await screen.findByRole('region', { name: 'Profile' });
    await expectNoAxeViolations(container);
  });
});
