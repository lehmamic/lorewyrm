import { act, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { choiceParameter, textParameter } from './url-parameter';
import type { UrlSchema } from './url-schema';
import { useUrlAction } from './use-url-action';
import { type ChangeUrlState, UrlHistory, useUrlState } from './use-url-state';

type State = { search: string; tab: 'a' | 'b' };

const schema: UrlSchema<State> = { search: textParameter('q'), tab: choiceParameter('tab', ['a', 'b'], 'a') };

function renderState(path: string) {
  let latest: ChangeUrlState<State> = () => undefined;
  function Probe() {
    const [{ search, tab }, change] = useUrlState(schema);
    latest = change;
    return <output>{`${search}|${tab}`}</output>;
  }
  const router = createMemoryRouter(
    [
      { path: '/list', element: <Probe /> },
      { path: '/other', element: null },
    ],
    { initialEntries: ['/start', path], initialIndex: 1 },
  );
  render(<RouterProvider router={router} />);

  return { router, change: () => latest, shown: () => screen.getByRole('status').textContent };
}

describe('useUrlState', () => {
  it('pushes by default and goes back', async () => {
    const { router, change, shown } = renderState('/list?tab=nothing&x=1#top');
    expect(shown()).toBe('|a');

    act(() => change()({ tab: 'b' }));
    expect(shown()).toBe('|b');
    expect(router.state.location).toMatchObject({ search: '?tab=b&x=1', hash: '#top' });

    await act(() => router.navigate(-1));
    expect(shown()).toBe('|a');
  });

  it('replaces on request', async () => {
    const { router, change, shown } = renderState('/list');

    act(() => change()({ search: 'toad' }, { history: UrlHistory.Replace }));
    expect(shown()).toBe('toad|a');

    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe('/start');
  });

  it('does not navigate without a change', () => {
    const { router, change } = renderState('/list?q=toad');
    const { key } = router.state.location;

    act(() => change()({ search: 'toad', tab: 'a' }));

    expect(router.state.location.key).toBe(key);
  });

  it('builds changes of one tick on each other', () => {
    const { router, change } = renderState('/list');

    act(() => {
      change()({ search: 'toad' });
      change()({ tab: 'b' });
    });

    expect(router.state.location.search).toBe('?q=toad&tab=b');
  });

  it('ignores a late change after leaving the page', async () => {
    const { router, change } = renderState('/list');
    const late = change();
    await act(() => router.navigate('/other'));

    act(() => late({ search: 'toad' }, { history: UrlHistory.Replace }));

    expect(router.state.location).toMatchObject({ pathname: '/other', search: '' });
  });
});

describe('useUrlAction', () => {
  function renderAction(path: string) {
    function Probe() {
      const [isOpen, setIsOpen] = useUrlAction('new');
      return <button onClick={() => setIsOpen(false)}>{isOpen ? 'open' : 'closed'}</button>;
    }
    const router = createMemoryRouter([{ path: '/list', element: <Probe /> }], { initialEntries: [path] });
    render(<RouterProvider router={router} />);
    return router;
  }

  it('opens once, takes the parameter out of the URL and opens again on request', async () => {
    const router = renderAction('/list?new=1&x=1');
    const button = screen.getByRole('button');

    expect(button).toHaveTextContent('open');
    expect(router.state.location.search).toBe('?x=1');

    act(() => button.click());
    expect(button).toHaveTextContent('closed');

    await act(() => router.navigate('/list?new=1'));
    expect(button).toHaveTextContent('open');
    expect(router.state.location.search).toBe('');
  });

  it('stays closed without the parameter', () => {
    renderAction('/list');
    expect(screen.getByRole('button')).toHaveTextContent('closed');
  });
});
