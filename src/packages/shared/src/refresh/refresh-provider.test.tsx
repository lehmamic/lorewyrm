import { act, createEvent, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { Locale } from '../i18n/locale';
import { createFixtureApi, worldFixture } from '../test/api-fixtures';
import { deferred } from '../test/deferred';
import { renderApp } from '../test/render-app';

function setUp(options: Parameters<typeof renderApp>[0] = {}) {
  const world = worldFixture({ name: 'Aerthos' });
  const fetchGraphQL = createFixtureApi({ worlds: [world] });
  const result = renderApp({ path: '/worlds?q=a', fetchGraphQL, ...options });

  return { ...result, world, fetchGraphQL };
}

function setOnline(isOnline: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(isOnline);
  act(() => void window.dispatchEvent(new Event(isOnline ? 'online' : 'offline')));
}

function pressRefresh(options: KeyboardEventInit = {}) {
  const event = createEvent.keyDown(document.body, { key: 'r', ctrlKey: true, ...options });
  fireEvent(document.body, event);
  return event;
}

describe('RefreshProvider', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads the view again with the button and keeps it on the screen meanwhile', async () => {
    const user = userEvent.setup();
    const { world, fetchGraphQL, router, container } = setUp();
    expect((await screen.findAllByText('Aerthos')).length).toBeGreaterThan(0);
    const gate = deferred<void>();
    const answer = fetchGraphQL.getMockImplementation()!;
    fetchGraphQL.mockImplementation(async (request) => {
      await gate.promise;
      return answer(request);
    });
    world.name = 'Aerthos Reborn';

    const button = screen.getByRole('button', { name: 'Refresh' });
    await user.click(button);

    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByText('Aerthos').length).toBeGreaterThan(0);
    await expectNoAxeViolations(container);
    gate.resolve();
    expect((await screen.findAllByText('Aerthos Reborn')).length).toBeGreaterThan(0);
    await waitFor(() => expect(button).not.toHaveAttribute('aria-busy'));
    expect(router.state.location.search).toBe('?q=a');
  });

  it('takes the shortcut of the browser reload', async () => {
    const { world } = setUp();
    await screen.findAllByText('Aerthos');
    world.name = 'Aerthos Reborn';

    expect(pressRefresh().defaultPrevented).toBe(true);

    expect((await screen.findAllByText('Aerthos Reborn')).length).toBeGreaterThan(0);
  });

  it('leaves the full reload and handled keys alone', async () => {
    const { fetchGraphQL } = setUp();
    await screen.findAllByText('Aerthos');
    fetchGraphQL.mockClear();

    expect(pressRefresh({ shiftKey: true }).defaultPrevented).toBe(false);
    expect(pressRefresh({ ctrlKey: false }).defaultPrevented).toBe(false);
    expect(pressRefresh({ repeat: true }).defaultPrevented).toBe(true);

    expect(fetchGraphQL).not.toHaveBeenCalled();
  });

  it.each([
    [Locale.English, 'Offline – data may be outdated', 'Refresh'],
    [Locale.German, 'Offline – Daten können veraltet sein', 'Aktualisieren'],
  ])('says that it is offline and refreshes when the connection is back in %s', async (locale, notice, label) => {
    const { world, fetchGraphQL } = setUp({ locale });
    await screen.findAllByText('Aerthos');
    fetchGraphQL.mockClear();

    setOnline(false);
    expect(await screen.findByText(notice)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: label })).toBeDisabled();
    expect(pressRefresh().defaultPrevented).toBe(true);
    expect(fetchGraphQL).not.toHaveBeenCalled();
    world.name = 'Aerthos Reborn';
    setOnline(true);

    expect((await screen.findAllByText('Aerthos Reborn')).length).toBeGreaterThan(0);
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });

  it('says when a refresh by hand fails, but not when an automatic one does', async () => {
    const user = userEvent.setup();
    const { fetchGraphQL } = setUp();
    await screen.findAllByText('Aerthos');
    fetchGraphQL.mockClear();
    fetchGraphQL.mockRejectedValue(new Error('unreachable'));

    setOnline(true);
    await waitFor(() => expect(fetchGraphQL).toHaveBeenCalled());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Refresh' })).not.toHaveAttribute('aria-busy'));
    expect(screen.queryByText('That did not work')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Refresh' }));

    expect((await screen.findAllByText('That did not work')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Aerthos').length).toBeGreaterThan(0);
  });
});
