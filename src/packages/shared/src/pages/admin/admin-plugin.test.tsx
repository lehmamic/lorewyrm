import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { packFixture as pack, pluginVersionFixture as plugin, renderExtensions } from '../../test/extension-fixtures';

const path = '/admin/extensions/plugins/dnd-2024';

describe('AdminPlugin', () => {
  it('shows the facts, every installed version and the packs of the plugin', async () => {
    const { container } = renderExtensions({
      path,
      plugins: [
        plugin({ pluginId: 'dnd-2024@2.0.0-rc.1', version: '2.0.0-rc.1', isActive: false }),
        plugin(),
        plugin({ pluginId: 'dnd-2024@1.0.0', version: '1.0.0', isActive: false }),
      ],
      packs: [
        pack({ id: 'pack-srd', packId: 'dnd-2024-srd', isFromPlugin: true }),
        pack({ packId: 'dnd-2024-phb', entryCount: 1200 }),
        pack({ id: 'pack-other', packId: 'chess-core', systemId: 'chess' }),
      ],
    });

    const facts = within((await screen.findByRole('region', { name: 'D&D 2024' })).querySelector('dl')!);
    expect(facts.getByText('API version').nextSibling).toHaveTextContent('1.4');
    expect(facts.getByText('Version').nextSibling).toHaveTextContent('1.1.0');
    expect(facts.getByText('Languages').nextSibling).toHaveTextContent('English, German');
    expect(facts.getByText('License').nextSibling).toHaveTextContent('CC-BY-4.0');
    expect(facts.getByText('Installed').nextSibling).toHaveTextContent('2026');

    const versions = within(screen.getByRole('table', { name: 'Installed versions' }))
      .getAllByRole('row')
      .slice(1);
    expect(versions).toHaveLength(3);
    expect(versions[0]).toHaveTextContent(/2\.0\.0-rc\.1.*Prerelease/);
    expect(versions[1]).toHaveTextContent(/1\.1\.0.*Active/);
    expect(versions[2]).toHaveTextContent(/1\.0\.0.*Installed/);

    const brought = within(screen.getByRole('table', { name: 'Packs that came with it' }));
    expect(brought.getByRole('link', { name: 'dnd-2024-srd' })).toHaveAttribute(
      'href',
      '/admin/extensions/packs/dnd-2024-srd',
    );
    const dependent = within(screen.getByRole('table', { name: 'Packs that depend on it' }));
    expect(dependent.getByRole('row', { name: /dnd-2024-phb/ })).toHaveTextContent('1.0.01,200Active');
    expect(dependent.getByRole('link', { name: 'dnd-2024-phb' })).toHaveAttribute(
      'href',
      '/admin/extensions/packs/dnd-2024-phb',
    );
    expect(screen.queryByText('chess-core')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'All extensions' })).toHaveAttribute('href', '/admin/extensions');
    await expectNoAxeViolations(container);
  });

  it.each([
    ['KEPT_FOR_STUDIO', 'Kept for Studio 0.10.0, which cannot run a newer version yet.'],
    ['WAITS_FOR_MIGRATION', 'Goes by itself when the characters and stat blocks are converted.'],
    ['STUDIO_UNKNOWN', 'Kept because it is not known which version the newest Studio can run.'],
    ['REMOVABLE', 'Replaced by a newer version, goes by itself soon.'],
  ])('says why a replaced version is still there: %s', async (superseded, reason) => {
    const keptForStudio = superseded === 'KEPT_FOR_STUDIO' ? '0.10.0' : null;
    renderExtensions({
      path,
      plugins: [plugin(), plugin({ version: '1.0.0', isActive: false, superseded, keptForStudio })],
    });

    const versions = within(await screen.findByRole('table', { name: 'Installed versions' }));
    expect(versions.getByRole('row', { name: /1\.0\.0/ })).toHaveTextContent(reason);
    expect(versions.getAllByText(reason)).toHaveLength(1);
  });

  it('says when no pack belongs to it', async () => {
    renderExtensions({ path, packs: [] });

    expect(await screen.findByText('This plugin brings no content pack')).toBeInTheDocument();
    expect(screen.getByText('No content pack depends on this plugin')).toBeInTheDocument();
  });

  it('leads back when the plugin is not installed', async () => {
    renderExtensions({ path: '/admin/extensions/plugins/mausritter' });

    expect(await screen.findByText('This plugin is not installed')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to the extensions' })).toHaveAttribute('href', '/admin/extensions');
  });

  it('is only open to administrators', async () => {
    renderExtensions({ path, isAdministrator: false });

    expect(await screen.findByText('Only administrators can open this area')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
