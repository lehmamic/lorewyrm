import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { renderApp } from '../test/render-app';

function Broken(): never {
  throw new Error('No data returned for operation `appShellQuery`');
}

describe('a page that cannot be rendered', () => {
  it('shows a general sentence instead of the error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    renderApp({ shellExtension: <Broken /> });

    expect(await screen.findByRole('heading', { name: 'This page could not be shown' })).toBeInTheDocument();
    expect(document.body).toHaveTextContent('Something went wrong. Check your connection and try again.');
    expect(document.body).not.toHaveTextContent('appShellQuery');
    vi.restoreAllMocks();
  });
});
