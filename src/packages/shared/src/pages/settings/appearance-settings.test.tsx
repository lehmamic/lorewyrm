import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Locale } from '../../i18n/locale';
import { createFixtureApi } from '../../test/api-fixtures';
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

  it('shows the units of the language until one is chosen, and stores the choice', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn(() => ({ updateMyPreferences: { preferences: null, errors: null } }));
    renderApp({ path: '/settings/appearance', fetchGraphQL: createFixtureApi({ onMutation }) });
    expect(await screen.findByRole('radio', { name: 'Imperial' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'Metric' }));

    expect(screen.getByRole('radio', { name: 'Metric' })).toBeChecked();
    expect(onMutation).toHaveBeenCalledWith('useUpdateMyPreferencesMutation', {
      input: { measurementSystem: 'METRIC' },
    });
    expect(window.localStorage.getItem('dm-tool-measurement-system')).toBe('metric');
  });

  it('shows A4 until a paper size is chosen, and stores the choice', async () => {
    const user = userEvent.setup();
    const onMutation = vi.fn(() => ({ updateMyPreferences: { preferences: null, errors: null } }));
    renderApp({ path: '/settings/appearance', fetchGraphQL: createFixtureApi({ onMutation }) });
    expect(await screen.findByRole('radio', { name: 'A4' })).toBeChecked();

    await user.click(screen.getByRole('radio', { name: 'Letter' }));

    expect(screen.getByRole('radio', { name: 'Letter' })).toBeChecked();
    expect(onMutation).toHaveBeenCalledWith('useUpdateMyPreferencesMutation', { input: { paperFormat: 'LETTER' } });
    expect(window.localStorage.getItem('dm-tool-paper-format')).toBe('letter');
  });

  it('shows metric units in German', async () => {
    renderApp({ path: '/settings/appearance', locale: Locale.German });

    expect(await screen.findByRole('radio', { name: 'Metrisch' })).toBeChecked();
  });
});
