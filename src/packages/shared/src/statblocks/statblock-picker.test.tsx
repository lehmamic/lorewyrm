import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { RelayEnvironmentProvider } from 'react-relay';
import { describe, expect, it } from 'vitest';

import { LootEditor } from '../loot/loot-editor';
import { createRelayEnvironment } from '../relay/create-relay-environment';
import { createFixtureApi } from '../test/api-fixtures';
import { entryFixture } from '../test/compendium-fixtures';
import { Providers } from '../test/render-app';
import { StatblockPicker } from './statblock-picker';

const view = JSON.stringify({
  groups: [
    { id: 'small', label: { en: 'Small beasts' }, tags: ['small'] },
    { id: 'large', label: { en: 'Large beasts' }, tags: ['large'] },
  ],
});
const beast = (name: string, tag: string) =>
  entryFixture({ id: `demo:monster:${name}`, type: 'monster', name, view, tags: [tag] });
const beasts = [beast('Wren', 'small'), beast('Aurochs', 'large'), beast('Bear', 'large')];

// Why: the search of a picker reads plain nodes, not the edges of the compendium lists.
const search = () => ({ compendiumEntries: { nodes: beasts } });

const gem = entryFixture({
  id: 'demo:gem:amber',
  type: 'gem',
  name: 'Red Amber',
  typeDefinition: JSON.stringify({ type: 'gem', name: { en: 'Stone' }, plural: { en: 'Stones' } }),
});

const scope = { campaignId: 'campaign-1', systemId: 'demo', types: ['monster'] };

const options = (group: string) =>
  within(screen.getByRole('group', { name: group }))
    .getAllByRole('option')
    .map((option) => option.textContent);

function renderSearch(children: ReactNode, onQuery: () => Record<string, unknown> = search) {
  render(
    <Providers>
      <RelayEnvironmentProvider environment={createRelayEnvironment(createFixtureApi({ onQuery }))}>
        {children}
      </RelayEnvironmentProvider>
    </Providers>,
  );
}

it('finds an NPC by its name in another language', async () => {
  const user = userEvent.setup();
  const npcs = [
    { id: 'npc-1', name: 'Zollwart', searchTexts: ['Toll keeper'] },
    { id: 'npc-2', name: 'Fischerin', searchTexts: [] },
  ];
  renderSearch(<StatblockPicker label="Opponent" value={null} npcs={npcs} onChange={() => {}} {...scope} />);

  await user.type(screen.getByRole('combobox', { name: 'Opponent' }), 'keeper');

  expect(options('NPCs')).toEqual(['Zollwart']);
});

describe('compendium results of a search', () => {
  it('heads the groups of the stat block picker and keeps the order of the server', async () => {
    renderSearch(<StatblockPicker label="Stat block" value={null} onChange={() => {}} {...scope} />);

    await screen.findByRole('option', { name: /Wren/ });

    expect(options('Compendium · Small beasts')).toEqual([expect.stringContaining('Wren')]);
    expect(options('Compendium · Large beasts')).toEqual([
      expect.stringContaining('Aurochs'),
      expect.stringContaining('Bear'),
    ]);
  });

  it('heads the groups of the loot search', async () => {
    renderSearch(<LootEditor scope={scope} items={[]} onChange={() => {}} />);

    await userEvent.setup().type(await screen.findByRole('combobox', { name: 'Add loot' }), 'r');

    expect(await screen.findByRole('group', { name: 'Compendium · Large beasts' })).toBeInTheDocument();
    expect(options('Compendium · Small beasts')).toEqual([expect.stringContaining('Wren')]);
  });
  it('heads a type without groups with the name the plugin gives it', async () => {
    renderSearch(<StatblockPicker label="Stat block" value={null} onChange={() => {}} {...scope} />, () => ({
      compendiumEntries: { nodes: [...beasts, gem] },
    }));

    await screen.findByRole('option', { name: /Red Amber/ });

    expect(options('Compendium · Stones')).toEqual([expect.stringContaining('Red Amber')]);
  });
});
