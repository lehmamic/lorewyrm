import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { RelayEnvironmentProvider } from 'react-relay';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { ReplaceEntryDialog } from '../compendium-cleanup/replace-entry-dialog';
import { LootEditor } from '../loot/loot-editor';
import { createRelayEnvironment, type FetchGraphQL } from '../relay/create-relay-environment';
import { createFixtureApi } from '../test/api-fixtures';
import { entryFixture } from '../test/compendium-fixtures';
import { stubIntersections } from '../test/intersection';
import { Providers } from '../test/render-app';
import { StatblockPicker } from './statblock-picker';

const pageSize = 50;
const view = JSON.stringify({
  groups: [
    { id: 'small', label: { en: 'Small beasts' }, tags: ['small'] },
    { id: 'large', label: { en: 'Large beasts' }, tags: ['large'] },
  ],
});
const nameOf = (index: number) => `Beast ${String(index).padStart(3, '0')}`;
// The group of the small ones ends in the middle of the second page.
const beasts = Array.from({ length: 120 }, (_, index) =>
  entryFixture({
    id: `demo:monster:beast-${index}`,
    type: 'monster',
    name: nameOf(index),
    view,
    tags: [index < 70 ? 'small' : 'large'],
  }),
);
const scope = { campaignId: 'campaign-1', systemId: 'demo', types: ['monster'] };

function setUp(children: ReactNode, { failing = 0, shift = 0, all = beasts } = {}) {
  const intersections = stubIntersections();
  const cursors: unknown[] = [];
  let failures = failing;
  const answer = createFixtureApi({
    onQuery: (name, { cursor, search }) => {
      if (name !== 'useEntrySearchQuery') {
        return {};
      }
      const hits = all.filter((beast) => beast.name.includes((search as string | null) ?? ''));
      const start = cursor ? Number(cursor) + 1 : 0;
      const nodes = hits.slice(Math.max(start - (cursor ? shift : 0), 0), start + pageSize);
      return {
        compendiumEntries: {
          totalCount: hits.length,
          pageInfo: { endCursor: String(start + pageSize - 1), hasNextPage: start + pageSize < hits.length },
          nodes,
        },
      };
    },
  });
  const fetchGraphQL: FetchGraphQL = (request) => {
    if (request.query.includes('query useEntrySearchQuery')) {
      cursors.push(request.variables.cursor);
      if (request.variables.cursor && failures > 0) {
        failures -= 1;
        return Promise.reject(new Error('offline'));
      }
    }
    return answer(request);
  };
  const { container } = render(
    <Providers>
      <RelayEnvironmentProvider environment={createRelayEnvironment(fetchGraphQL)}>{children}</RelayEnvironmentProvider>
    </Providers>,
  );

  return { ...intersections, container, cursors, user: userEvent.setup() };
}

const picker = <StatblockPicker label="Stat block" value={null} onChange={() => {}} {...scope} />;
const highlighted = () => screen.getByRole('option', { selected: true });
const options = () => screen.queryAllByRole('option').map((option) => option.textContent);
const countOf = (group: string) => within(screen.getByRole('group', { name: group })).getAllByRole('option').length;

async function scrollThrough(scrollToTheEnd: () => void) {
  for (const loaded of [50, 100]) {
    await waitFor(() => expect(options()).toHaveLength(loaded));
    scrollToTheEnd();
  }
  await waitFor(() => expect(options()).toHaveLength(beasts.length));
}

describe('lists of found entries with more than one page', () => {
  it('reaches every stat block by scrolling, with the groups and the order of the server', async () => {
    const { scrollToTheEnd, container, cursors } = setUp(picker);

    await waitFor(() => expect(options()).toHaveLength(pageSize));
    expect(screen.getByRole('status')).toHaveTextContent('120 matches');
    await expectNoAxeViolations(container);
    await scrollThrough(scrollToTheEnd);

    expect(options().map((text) => text!.slice(0, nameOf(0).length))).toEqual(beasts.map(({ name }) => name));
    expect(screen.getAllByRole('group')).toHaveLength(2);
    expect(countOf('Compendium · Small beasts')).toBe(70);
    expect(countOf('Compendium · Large beasts')).toBe(50);
    scrollToTheEnd();
    expect(cursors).toEqual([null, '49', '99']);
  });

  it('reaches every item of the loot without a text and adds none by accident', async () => {
    const onChange = vi.fn();
    const { scrollToTheEnd, container, user } = setUp(<LootEditor scope={scope} items={[]} onChange={onChange} />);

    expect(options()).toEqual([]);
    await user.click(screen.getByRole('combobox', { name: 'Add loot' }));
    await scrollThrough(scrollToTheEnd);
    expect(screen.getByRole('status')).toHaveTextContent('120 matches');
    await expectNoAxeViolations(container);

    expect(screen.queryByRole('option', { selected: true })).not.toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(onChange).not.toHaveBeenCalled();
    await user.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith([expect.objectContaining({ entryId: 'demo:monster:beast-0' })]);
  });

  it('highlights nothing after the text of the loot was cleared', async () => {
    const { user } = setUp(<LootEditor scope={scope} items={[]} onChange={() => {}} />);

    await user.type(screen.getByRole('combobox', { name: 'Add loot' }), '119');
    await waitFor(() => expect(options()).toHaveLength(2));
    expect(screen.getByRole('option', { selected: true })).toHaveAccessibleName(/Add «119»/);
    await user.keyboard('{Backspace}{Backspace}{Backspace}');
    await waitFor(() => expect(options()).toHaveLength(pageSize));

    expect(screen.queryByRole('option', { selected: true })).not.toBeInTheDocument();
  });

  it('reaches every replacement and does not count the replaced entry', async () => {
    const { scrollToTheEnd, user } = setUp(
      <ReplaceEntryDialog
        entryId="demo:monster:beast-3"
        name="Beast 003"
        hasReplacement={false}
        onReplaced={() => {}}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Choose a replacement' }));
    for (const loaded of [49, 99]) {
      await waitFor(() => expect(options()).toHaveLength(loaded));
      expect(screen.getByRole('status')).toHaveTextContent('119 matches');
      scrollToTheEnd();
    }

    await waitFor(() => expect(options()).toHaveLength(119));
  });

  it('shows an entry once when the pages moved meanwhile', async () => {
    const { scrollToTheEnd } = setUp(picker, { shift: 3 });

    await scrollThrough(scrollToTheEnd);

    expect(new Set(options()).size).toBe(beasts.length);
  });

  it('offers to try again when the next page could not be loaded', async () => {
    const { scrollToTheEnd, user } = setUp(picker, { failing: 1 });
    await waitFor(() => expect(options()).toHaveLength(pageSize));
    scrollToTheEnd();

    await user.click(await screen.findByRole('option', { name: /could not be loaded. Try again/ }));

    expect(highlighted()).toHaveTextContent(nameOf(49));
    await waitFor(() => expect(options()).toHaveLength(100));
    expect(highlighted()).toHaveTextContent(nameOf(49));
  });

  it('adds no other item when loading is tried again with Enter', async () => {
    const onChange = vi.fn();
    const { scrollToTheEnd, user } = setUp(<LootEditor scope={scope} items={[]} onChange={onChange} />, { failing: 1 });
    await user.click(screen.getByRole('combobox', { name: 'Add loot' }));
    await waitFor(() => expect(options()).toHaveLength(pageSize));
    scrollToTheEnd();
    await screen.findByRole('option', { name: /could not be loaded. Try again/ });

    await user.keyboard('{End}{Enter}');
    await waitFor(() => expect(options()).toHaveLength(100));

    expect(onChange).not.toHaveBeenCalled();
    expect(highlighted()).toHaveTextContent(nameOf(49));
  });

  it('keeps the highlighted row when the next page brings a type with groups', async () => {
    const plain = beasts.slice(0, 60).map((beast) => ({ ...beast, type: 'gear', view: null, tags: [] }));
    const { scrollToTheEnd, user } = setUp(
      <StatblockPicker label="Stat block" value={null} onChange={() => {}} {...scope} types={gearAndMonsters} />,
      { all: [...plain, ...beasts.slice(60)] },
    );
    await waitFor(() => expect(options()).toHaveLength(pageSize));
    await user.click(screen.getByRole('combobox', { name: 'Stat block' }));
    await user.keyboard('{End}{ArrowDown}');
    expect(highlighted()).toHaveTextContent(nameOf(49));

    scrollToTheEnd();
    await waitFor(() => expect(options()).toHaveLength(100));

    expect(highlighted()).toHaveTextContent(nameOf(49));
  });

  it('starts with the first page again for another text', async () => {
    const { scrollToTheEnd, user } = setUp(picker);
    await waitFor(() => expect(options()).toHaveLength(pageSize));
    scrollToTheEnd();
    await waitFor(() => expect(options()).toHaveLength(100));

    await user.type(screen.getByRole('combobox', { name: 'Stat block' }), '11');

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('11 matches'));
    expect(options()).toHaveLength(11);
  });

  it('keeps one flat list when every type is searched', async () => {
    setUp(<StatblockPicker label="Stat block" value={null} onChange={() => {}} {...scope} types={everyType} />);

    await waitFor(() => expect(options()).toHaveLength(pageSize));

    expect(countOf('Compendium')).toBe(pageSize);
  });
});

const everyType: string[] = [];
const gearAndMonsters = ['gear', 'monster'];
