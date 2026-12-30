import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { RelayEnvironmentProvider } from 'react-relay';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { createLinkIndex } from '../links/link-index';
import { LinkIndexContext } from '../links/link-index-context';
import { createRelayEnvironment } from '../relay/create-relay-environment';
import { createFixtureApi } from '../test/api-fixtures';
import { entryFixture } from '../test/compendium-fixtures';
import { compendiumTarget, translated } from '../test/link-fixtures';
import { Providers } from '../test/render-app';
import { LootEditor } from './loot-editor';
import { type LootItem, lootItemsOf } from './loot-item';

const entry = (id: string, name: string, source: string) =>
  entryFixture({
    id,
    type: 'item',
    name,
    data: null,
    sources: [{ __typename: 'CompendiumEntrySource', source, kind: 'srd', page: null }],
    rarity: { __typename: 'EntryRarity', level: 2, name: 'Uncommon' },
  });

const entries = [
  entry('x:item:spear', 'Spear', 'srd'),
  entry('x:item:amulet-a', 'Amulet', 'srd'),
  entry('x:item:amulet-b', 'Amulet', 'homebrew'),
];
const targets = [
  translated(compendiumTarget('x:item:spear', 'Spear', 'item'), 'en', { de: 'Speer' }),
  compendiumTarget('x:item:amulet-a', 'Amulet', 'item'),
  compendiumTarget('x:item:amulet-b', 'Amulet', 'item'),
];
const scope = { campaignId: 'campaign-1', systemId: 'x', types: ['item'] };

function setUp({ campaignId = scope.campaignId, isCompendiumMissing = false, quantity = 1 } = {}) {
  const saved: { items: readonly LootItem[]; answer: () => void } = { items: [], answer: () => {} };
  const index = createLinkIndex({
    campaignId,
    worldId: null,
    targets,
    types: { loot: [], statblock: [] },
    isCompendiumMissing,
    locale: 'en',
  });

  function Editor() {
    const [items, setItems] = useState<LootItem[]>([]);
    saved.items = items;
    saved.answer = () => setItems(lootItemsOf);
    return <LootEditor scope={scope} items={items} onChange={setItems} quantity={quantity} />;
  }

  const view = render(
    <Providers>
      <RelayEnvironmentProvider environment={createRelayEnvironment(createFixtureApi({ compendium: entries }))}>
        <LinkIndexContext value={index}>
          <Editor />
        </LinkIndexContext>
      </RelayEnvironmentProvider>
    </Providers>,
  );
  const search = screen.getByRole('combobox', { name: 'Add loot' });

  return { ...view, saved, search, user: userEvent.setup() };
}

const first = () => screen.getAllByRole('option')[0]!;
const listed = () => within(screen.getByRole('list', { name: 'Loot' }));

describe('LootEditor', () => {
  it('links a text that names one item, with its amount', async () => {
    const { user, search, saved, container } = setUp();

    await user.type(search, '3x Speer');
    expect(first()).toHaveAccessibleName(/Add «3x Speer» as 3 × Spear/);
    expect(await within(first()).findByText('Uncommon')).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /as free text/ })).not.toBeInTheDocument();
    expect(screen.queryByText(/Nothing found/)).not.toBeInTheDocument();
    await expectNoAxeViolations(container);
    await user.keyboard('{Enter}');

    expect(saved.items).toMatchObject([{ entryId: 'x:item:spear', text: null, name: 'Spear', count: 3 }]);
    expect(listed().getByRole('listitem', { name: '3 × Spear' })).toBeInTheDocument();
    expect(search).toHaveValue('');
  });

  it('asks which item is meant when several have the name', async () => {
    const { user, search, saved, container } = setUp();

    await user.type(search, '2 amulet');
    expect(first()).toHaveAccessibleName(/Add «2 amulet».*2 items have this name/);
    await user.keyboard('{Enter}');

    expect(saved.items).toEqual([]);
    expect(search).toHaveFocus();
    expect(screen.getByRole('status')).toHaveTextContent('Several items have this name. Choose the one you mean.');
    const question = screen.getByRole('group', { name: 'Which item is «2 amulet»?' });
    expect(await within(question).findByRole('option', { name: /2 × Amulet.*homebrew/ })).toBeInTheDocument();
    expect(within(question).getAllByRole('option')).toHaveLength(3);
    expect(screen.getAllByRole('option')).toHaveLength(3);
    await expectNoAxeViolations(container);
    await user.click(within(question).getByRole('option', { name: /homebrew/ }));

    expect(saved.items).toMatchObject([{ entryId: 'x:item:amulet-b', count: 2 }]);
  });

  it('answers the question with the keyboard while the results of the search are listed', async () => {
    const { user, search, saved } = setUp();

    await user.type(search, 'Amulet');
    await screen.findByRole('group', { name: /^Compendium/ });
    await user.keyboard('{Enter}');
    expect(first()).toHaveAttribute('aria-selected', 'true');
    await user.keyboard('{ArrowDown}{Enter}');

    expect(saved.items).toMatchObject([{ entryId: 'x:item:amulet-b' }]);
  });

  it('says that a text is not linked while the names are missing', async () => {
    const { user, search } = setUp({ isCompendiumMissing: true });

    await user.type(search, 'Silver key');

    expect(screen.getByRole('status')).toHaveTextContent(
      'The names of the items are not loaded, so this stays a text.',
    );
  });

  it('keeps the text when none of the items is meant', async () => {
    const { user, search, saved } = setUp();

    await user.type(search, 'Amulet');
    await user.click(first());
    await user.click(screen.getByRole('option', { name: /Add «Amulet» as free text/ }));

    expect(saved.items).toMatchObject([{ entryId: null, text: 'Amulet', count: 1 }]);
  });

  it('leaves the question as soon as the text changes', async () => {
    const { user, search } = setUp();

    await user.type(search, 'Amulet');
    await user.click(first());
    await user.type(search, 's');
    await user.type(search, '{Backspace}');

    expect(screen.queryByRole('group', { name: /Which item/ })).not.toBeInTheDocument();
    expect(first()).toHaveAccessibleName(/2 items have this name/);
  });

  it.each([
    ['text that names no item', 'Silver key', {}],
    ['text while the links of another campaign are loaded', 'Spear', { campaignId: 'campaign-2' }],
  ])('offers free text for a %s', async (_, text, options) => {
    const { user, search, saved } = setUp(options);

    await user.type(search, text);
    expect(first()).toHaveAccessibleName(`Add «${text}» as free text`);
    await user.keyboard('{Enter}');

    expect(saved.items).toMatchObject([{ entryId: null, text }]);
  });

  it('takes a click during which the server answers with the saved items', async () => {
    const { user, search, saved } = setUp({ quantity: 3 });
    await user.type(search, 'a silver whistle{Enter}');
    const carriers = within(screen.getByRole('radiogroup', { name: 'Who has a silver whistle' }));

    await user.pointer({ keys: '[MouseLeft>]', target: carriers.getByRole('radio', { name: 'Only some' }) });
    act(() => saved.answer());
    await user.pointer({ keys: '[/MouseLeft]', target: carriers.getByRole('radio', { name: 'Only some' }) });

    expect(saved.items).toMatchObject([{ text: 'a silver whistle', carriers: 1 }]);
  });

  it('turns a link into its text again', async () => {
    const { user, search, saved } = setUp();

    await user.type(search, '3x Spear');
    await user.click(first());
    await user.click(listed().getByRole('button', { name: 'Unlink 3 × Spear' }));

    expect(saved.items).toMatchObject([{ entryId: null, text: '3 × Spear', name: null, count: 1 }]);
    expect(listed().queryByRole('button', { name: /Unlink/ })).not.toBeInTheDocument();
    expect(search).toHaveFocus();
  });
});
