import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { Locale } from '../i18n/locale';
import { renderApp } from '../test/render-app';

const areaNames = async (navigation: string) =>
  within(await screen.findByRole('navigation', { name: navigation }))
    .getAllByRole('link')
    .map((link) => link.textContent);

describe('AppShellLayout', () => {
  it.each([
    [Locale.English, 'Areas', ['Dashboard', 'Worlds', 'Campaigns', 'My characters']],
    [Locale.German, 'Bereiche', ['Dashboard', 'Welten', 'Kampagnen', 'Meine Charaktere']],
  ])('lists the areas in the order of the workflow in %s', async (locale, navigation, names) => {
    renderApp({ locale });

    expect(await areaNames(navigation)).toEqual(names);
  });

  it('marks the active area', async () => {
    renderApp({ path: '/campaigns' });

    const areas = await screen.findByRole('navigation', { name: 'Areas' });
    expect(areas).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Campaigns' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
  });

  it('navigates between the areas', async () => {
    const user = userEvent.setup();
    const { router } = renderApp({ path: '/' });

    await user.click(await screen.findByRole('link', { name: 'Worlds' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Worlds' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/worlds');
  });

  it.each([
    ['/campaigns', 'Campaign context', 'No campaign yet'],
    ['/worlds', 'World context', 'No world yet'],
  ])('shows the context bar on %s', async (path, label, empty) => {
    renderApp({ path });

    const region = await screen.findByRole('region', { name: label });
    expect(await within(region).findByText(empty)).toBeInTheDocument();
  });

  it.each(['/', '/settings/profile'])('shows no context bar on %s', async (path) => {
    renderApp({ path });

    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('region', { name: /context/ })).not.toBeInTheDocument();
  });

  it('shows the action and the panel of the host app', async () => {
    renderApp({ path: '/', shellActions: <button type="button">Agent</button>, shellAside: <aside>Panel</aside> });

    expect(await screen.findByRole('button', { name: 'Agent' })).toBeInTheDocument();
    expect(screen.getByRole('complementary')).toHaveTextContent('Panel');
  });

  it('has no axe violations', async () => {
    const { container } = renderApp({ path: '/campaigns' });

    await screen.findByRole('region', { name: 'Campaign context' });
    await expectNoAxeViolations(container);
  });
});
