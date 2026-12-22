import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { renderApp } from '../../test/render-app';

describe('AppearanceSettings', () => {
  it('changes and stores the theme', async () => {
    const user = userEvent.setup();
    renderApp({ path: '/settings/appearance' });

    await user.click(await screen.findByRole('radio', { name: 'System' }));

    expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
    expect(window.localStorage.getItem('dm-tool-theme')).toBe('system');
  });

  it('changes the language at once', async () => {
    const user = userEvent.setup();
    renderApp({ path: '/settings/appearance' });

    await user.click(await screen.findByRole('combobox', { name: 'Language' }));
    await user.click(await screen.findByRole('option', { name: 'Deutsch' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Einstellungen' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Kampagnen' })).toBeInTheDocument();
    expect(window.localStorage.getItem('dm-tool-locale')).toBe('de');
  });
});
