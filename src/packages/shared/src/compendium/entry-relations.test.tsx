import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { Locale } from '../i18n/locale';
import { campaignFixture, createFixtureApi } from '../test/api-fixtures';
import {
  compendiumQueries,
  type EntryFixture,
  entryFixture,
  relationFixture,
  rulePluginFixture,
} from '../test/compendium-fixtures';
import { findDetails, queryDetails } from '../test/find-details';
import { renderApp } from '../test/render-app';

const crafts = ['Grafter', 'Beekeeper', 'Glazier', 'Cooper', 'Fletcher'];

const craftId = (name: string) => `glass-orchard:craft:${name.toLowerCase()}`;

const charmList = { type: 'spell', facet: 'crafts', value: craftId('Grafter') };

const grafter = entryFixture({
  id: craftId('Grafter'),
  systemId: 'glass-orchard',
  type: 'craft',
  name: 'Grafter',
  description: null,
  data: null,
  facets: [],
  relations: [
    relationFixture('path.craft', 'Paths', [{ label: 'Espalier', entryId: 'glass-orchard:path:espalier' }], {
      facet: null,
    }),
    relationFixture('spell.crafts', 'Charms', [], { facet: null, totalCount: 14, list: charmList }),
  ],
});

function charm(name: string, season: string, craftNames: string[]) {
  return entryFixture({
    id: `glass-orchard:spell:${name.toLowerCase().replace(' ', '-')}`,
    systemId: 'glass-orchard',
    name,
    description: null,
    data: null,
    facets: [
      { __typename: 'EntryFacet', key: 'crafts', label: 'Crafts', values: craftNames },
      { __typename: 'EntryFacet', key: 'season', label: 'Season', values: [season] },
      { __typename: 'EntryFacet', key: 'grade', label: 'Grade', values: ['Plain'] },
    ],
    relations: [
      relationFixture(
        'crafts',
        'Crafts',
        craftNames.map((craft) => ({ label: craft, entryId: craftId(craft) })),
      ),
      relationFixture('season', 'Season', [season]),
    ],
  });
}

const honeyLight = charm('Honey Light', 'Spring', crafts);
const amberSeal = charm('Amber Seal', 'Autumn', ['Grafter']);

async function open(path: string, entries: EntryFixture[] = [], locale?: Locale) {
  const user = userEvent.setup();
  const app = renderApp({
    path,
    locale,
    fetchGraphQL: createFixtureApi({
      campaigns: [
        campaignFixture({
          rulePlugin: rulePluginFixture,
          pitch: 'Ask for Honey Light.',
          compendiumLinkTargets: [
            {
              __typename: 'CompendiumLinkTarget',
              entryId: honeyLight.id,
              replacedIds: [] as string[],
              type: 'spell',
              name: honeyLight.name,
              wordForms: [] as string[],
              listForms: [] as string[],
            },
          ],
        }),
      ],
      onQuery: compendiumQueries([grafter, honeyLight, amberSeal, ...entries]),
    }),
  });

  return { ...app, user };
}

const entryPage = (id: string) => `/campaigns/campaign-1/compendium/entries/${encodeURIComponent(id)}`;

const namesIn = (list: HTMLElement) =>
  within(list)
    .getAllByRole('listitem')
    .map((item) => item.textContent);

describe('relationships of an entry', () => {
  it('names them with links and says each only once', async () => {
    await open(entryPage(honeyLight.id));

    const list = await screen.findByRole('list', { name: 'Crafts' });

    expect(namesIn(list)).toEqual(crafts);
    expect(within(list).getByRole('link', { name: 'Grafter' })).toHaveAttribute('href', entryPage(craftId('Grafter')));
    expect(namesIn(screen.getByRole('list', { name: 'Season' }))).toEqual(['Spring']);
    expect(screen.getAllByText('Season', { selector: 'dt' })).toHaveLength(1);
    expect(screen.getByText('Grade', { selector: 'dt' })).toBeInTheDocument();
    await expectNoAxeViolations(list.closest('dl')!);
  });

  it('keeps the relationships of each entry apart', async () => {
    const { router } = await open(entryPage(honeyLight.id));
    await screen.findByRole('list', { name: 'Season' });
    await router.navigate(entryPage(amberSeal.id));
    await screen.findByRole('heading', { level: 1, name: 'Amber Seal' });
    expect(namesIn(screen.getByRole('list', { name: 'Season' }))).toEqual(['Autumn']);
    await router.navigate(entryPage(honeyLight.id));

    await screen.findByRole('heading', { level: 1, name: 'Honey Light' });
    expect(namesIn(screen.getByRole('list', { name: 'Season' }))).toEqual(['Spring']);
  });

  it('leads to the filtered list when there are too many to name', async () => {
    const { user, router } = await open(entryPage(grafter.id));

    const all = await screen.findByRole('link', { name: 'Show all 14: Charms' });
    expect(all).toHaveTextContent('Show all 14');
    await user.click(all);

    expect(router.state.location.pathname).toBe('/campaigns/campaign-1/compendium');
    expect(Object.fromEntries(new URLSearchParams(router.state.location.search))).toEqual({
      type: 'spell',
      'f.crafts': craftId('Grafter'),
    });
  });

  it('names the rule system in the address of the list outside of a campaign', async () => {
    await open(`/compendium/entries/${encodeURIComponent(grafter.id)}`);

    const all = await screen.findByRole('link', { name: 'Show all 14: Charms' });

    const search = new URL(all.getAttribute('href')!, 'http://localhost').searchParams;
    expect(search.get('system')).toBe('glass-orchard');
    expect(search.get('f.crafts')).toBe(craftId('Grafter'));
  });

  it('shows everything in the side bar', async () => {
    const { user } = await open('/campaigns/campaign-1');

    await user.click(await screen.findByRole('link', { name: 'Honey Light' }));
    const panel = within(await findDetails('Honey Light'));

    expect(namesIn(panel.getByRole('list', { name: 'Crafts' }))).toEqual(crafts);
    await expectNoAxeViolations(queryDetails()!);
  });

  it('shortens them in the popover of a link and opens the rest beside the page', async () => {
    const { user } = await open('/campaigns/campaign-1');

    await user.hover(await screen.findByRole('link', { name: 'Honey Light' }));
    const list = await screen.findByRole('list', { name: 'Crafts' });

    expect(namesIn(list)).toEqual([...crafts.slice(0, 3), '+2']);
    expect(screen.getAllByText('Season', { selector: 'dt' })).toHaveLength(1);
    await user.click(within(list).getByRole('button', { name: '+2 more: Crafts' }));
    expect(await findDetails('Honey Light')).toBeInTheDocument();
  });

  it('shows the first relationship of a type in a column of the list', async () => {
    await open('/campaigns/campaign-1/compendium?type=spell');

    const row = (await screen.findByRole('link', { name: 'Honey Light' })).closest('tr')!;

    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Name',
      'Crafts',
      'Details',
      'Peek',
    ]);
    const cells = within(row).getAllByRole('cell');
    expect(cells[1]).toHaveTextContent(crafts.join(', '));
    expect(cells[2]).toHaveTextContent(/^Spring · Plain$/);
    expect(within(cells[1]!).queryByRole('link')).not.toBeInTheDocument();
  });

  it('has no column without a chosen type', async () => {
    await open('/campaigns/campaign-1/compendium');

    await screen.findByRole('link', { name: 'Honey Light' });

    expect(screen.queryByRole('columnheader', { name: 'Crafts' })).not.toBeInTheDocument();
  });

  it('prints them as plain text', async () => {
    await open(`/campaigns/campaign-1/compendium/print?id=${encodeURIComponent(honeyLight.id)}`);

    const card = (await screen.findByRole('heading', { name: 'Honey Light' })).closest('article')!;

    expect(within(card).getByText('Crafts').nextElementSibling).toHaveTextContent(crafts.join(', '));
    expect(within(card).getAllByText('Season')).toHaveLength(1);
    expect(within(card).queryByRole('link')).not.toBeInTheDocument();
  });

  it('speaks German', async () => {
    await open(entryPage(grafter.id), [], Locale.German);

    expect(await screen.findByRole('link', { name: 'Alle 14 anzeigen: Charms' })).toBeInTheDocument();
  });
});
