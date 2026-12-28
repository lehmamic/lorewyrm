import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';

import { Locale } from '../i18n/locale';
import { campaignFixture, createFixtureApi } from '../test/api-fixtures';
import { compendiumQueries, entryFixture, rulePluginFixture } from '../test/compendium-fixtures';
import { renderApp } from '../test/render-app';

const ownShape = 'M4 4l16 16';

const spellType = {
  type: 'spell',
  name: { en: 'Charm', de: 'Zauberwerk' },
  plural: { en: 'Charms', de: 'Zauberwerke' },
  icon: { path: ownShape },
};
const craftType = {
  type: 'craft',
  name: { en: 'Craft', de: 'Handwerk' },
  plural: { en: 'Crafts', de: 'Handwerke' },
  icon: { name: 'feather' },
};
const monsterType = { type: 'monster', name: { en: 'Beast' }, plural: { en: 'Beasts' } };

const charm = entryFixture({ typeDefinition: JSON.stringify(spellType), facets: [], data: null });
const craft = entryFixture({
  id: 'dnd-2024:craft:grafter',
  type: 'craft',
  name: 'Grafter',
  typeDefinition: JSON.stringify(craftType),
  facets: [],
  data: null,
});
const beast = entryFixture({
  id: 'dnd-2024:monster:moth',
  type: 'monster',
  name: 'Lamp Moth',
  typeDefinition: JSON.stringify(monsterType),
  facets: [],
  data: null,
});
const sign = entryFixture({
  id: 'dnd-2024:weather-sign:halo',
  type: 'weather-sign',
  name: 'Halo',
  facets: [],
  data: null,
});
const entries = [charm, craft, beast, sign];

const base = '/campaigns/campaign-1';

const hasOwnShape = (element: Element) => element.querySelector(`svg path[d="${ownShape}"]`) !== null;
const iconOf = (element: Element) => element.querySelector('svg')?.getAttribute('class') ?? '';

function open(path: string, { locale = Locale.English } = {}) {
  const pack = { entries: [], entryTypes: [spellType, craftType, monsterType] };
  const campaign = campaignFixture({
    rulePlugin: { ...rulePluginFixture, pack: JSON.stringify(pack) },
    pitch: 'Ask for Ember Dart.',
    compendiumLinkTargets: [
      {
        __typename: 'CompendiumLinkTarget',
        entryId: charm.id,
        replacedIds: [] as string[],
        type: charm.type,
        name: charm.name,
        wordForms: [] as string[],
        listForms: [] as string[],
      },
    ],
  });
  const app = renderApp({
    path,
    locale,
    fetchGraphQL: createFixtureApi({ campaigns: [campaign], onQuery: compendiumQueries(entries) }),
  });

  return { ...app, user: userEvent.setup() };
}

const rowOf = async (name: string) => (await screen.findByRole('link', { name })).closest('tr')!;

describe('the names and icons of entry types', () => {
  it('name and mark the tabs and rows of the compendium', async () => {
    const { container } = open(`${base}/compendium`);

    const tab = await screen.findByRole('tab', { name: 'Charms 1' });
    expect(hasOwnShape(tab)).toBe(true);
    expect(iconOf(screen.getByRole('tab', { name: 'Crafts 1' }))).toContain('lucide-feather');
    expect(iconOf(screen.getByRole('tab', { name: 'Beasts 1' }))).toContain('lucide-skull');
    expect(iconOf(screen.getByRole('tab', { name: 'Weather sign 1' }))).toContain('lucide-file-text');

    expect(within(await rowOf('Ember Dart')).getByText('Charm')).toBeInTheDocument();
    expect(hasOwnShape(await rowOf('Ember Dart'))).toBe(true);
    expect(within(await rowOf('Halo')).getByText('Weather sign')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('are shown in the language of the reader, in English where the plugin has no text', async () => {
    open(`${base}/compendium`, { locale: Locale.German });

    expect(await screen.findByRole('tab', { name: 'Zauberwerke 1' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Handwerke 1' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Beasts 1' })).toBeInTheDocument();
    expect(within(await rowOf('Ember Dart')).getByText('Zauberwerk')).toBeInTheDocument();
  });

  it('name and mark the page of an entry', async () => {
    open(`${base}/compendium/entries/${encodeURIComponent(charm.id)}`);

    const badge = (await screen.findByText('Charm')).parentElement!;
    expect(hasOwnShape(badge)).toBe(true);
  });

  it('name and mark the entries of the side tool and name its types', async () => {
    const { user } = open(`${base}?tool=compendium`);
    const panel = within(await screen.findByRole('complementary', { name: 'Tool: Compendium' }));

    const row = await panel.findByRole('button', { name: /Ember Dart/ });
    expect(within(row).getByText('Charm')).toBeInTheDocument();
    expect(hasOwnShape(row)).toBe(true);

    await user.click(panel.getByRole('combobox', { name: 'Entry type' }));

    expect(await screen.findByRole('option', { name: 'Charms (1)' })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Weather sign (1)' })).toBeInTheDocument();
  });

  it('name and mark an entry in the popover of a link', async () => {
    const { user } = open(base);

    await user.hover(await screen.findByRole('link', { name: 'Ember Dart' }));

    const badge = (await screen.findByText('Charm')).parentElement!;
    expect(hasOwnShape(badge)).toBe(true);
  });

  it('title a printed list', async () => {
    open(`${base}/compendium/print?type=spell`);

    await waitFor(() => expect(document.title).toBe('Charms'));
  });
});

describe('the command bar', () => {
  it('names and marks a found entry by its type', async () => {
    const user = userEvent.setup();
    renderApp({ fetchGraphQL: createFixtureApi({ compendium: [charm], campaigns: [campaignFixture()] }), path: base });
    await screen.findByRole('button', { name: 'Search and commands' });

    await user.keyboard('{Control>}p{/Control}');
    await user.keyboard('ember');

    const option = await screen.findByRole('option', { name: /Ember Dart/ });
    expect(option).toHaveTextContent('Charm · sample-srd');
    expect(hasOwnShape(option)).toBe(true);
  });
});
