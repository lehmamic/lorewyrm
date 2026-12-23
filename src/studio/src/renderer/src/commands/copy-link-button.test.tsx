import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import type { StudioApi } from '../../../preload/studio-api';
import { createStudioPlatform } from '../platform/create-studio-platform';
import { renderAgent } from '../test/render-agent';
import { CopyLinkButton } from './copy-link-button';

function renderButton(copyLink: () => Promise<void>) {
  const api = { copyLink: vi.fn(copyLink) };
  const platform = createStudioPlatform(api as unknown as StudioApi);
  return { ...renderAgent(<CopyLinkButton />, { path: '/campaigns/c1?q=vex#plan', platform }), api };
}

describe('CopyLinkButton', () => {
  it('hands over the path of the open view with its search', async () => {
    const { api, container } = renderButton(() => Promise.resolve());

    await userEvent.click(await screen.findByRole('button', { name: 'Copy link' }));

    expect(api.copyLink).toHaveBeenCalledExactlyOnceWith('/campaigns/c1?q=vex#plan');
    expect(await screen.findByText('Link copied')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('says when the link could not be copied', async () => {
    renderButton(() => Promise.reject(new Error('denied')));

    await userEvent.click(await screen.findByRole('button', { name: 'Copy link' }));

    expect(await screen.findByText('The link could not be copied')).toBeInTheDocument();
  });
});
