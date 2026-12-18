import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@dm-tool/design-system/testing';

import { createFixtureApi, worldFixture } from '../../test/api-fixtures';
import { renderApp } from '../../test/render-app';

describe('WorldOverviewPage', () => {
  it('renders description and setting notes as Markdown', async () => {
    const { container } = renderApp({
      path: '/worlds/world-1',
      fetchGraphQL: createFixtureApi({
        worlds: [
          worldFixture({
            kind: 'OFFICIAL_SETTING',
            name: 'Eberron',
            settingName: 'Eberron',
            description: '## Khorvaire\n\nA continent after the **Last War**.',
            settingNotes: '- No dragonmarks\n- [Wiki](https://example.com)',
          }),
        ],
      }),
    });

    expect(await screen.findByRole('heading', { level: 2, name: 'Khorvaire' })).toBeInTheDocument();
    expect(screen.getByText('Last War', { selector: 'strong' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Setting notes' })).toBeInTheDocument();
    expect(screen.getByText('No dragonmarks').tagName).toBe('LI');
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Wiki' })).toHaveAttribute('target', '_blank');

    await expectNoAxeViolations(container);
  });

  it('shows no setting notes section without notes', async () => {
    renderApp({ path: '/worlds/world-1', fetchGraphQL: createFixtureApi({ worlds: [worldFixture()] }) });

    expect(await screen.findByText('A shattered continent.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Setting notes' })).not.toBeInTheDocument();
  });
});
