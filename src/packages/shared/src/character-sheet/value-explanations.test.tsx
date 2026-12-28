import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import { type CharacterDraft, type PluginBundle, pluginKey, type SheetSection } from '@lorewyrm/plugin-api';

import { AppCommandsProvider } from '../app-commands/app-commands-context';
import { CompendiumPeekContext } from '../compendium/compendium-peek-context';
import { Locale } from '../i18n/locale';
import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import { Providers } from '../test/render-app';
import { createTestPluginHost, testBundle } from '../test/test-plugin-host';
import { CharacterSheet } from './character-sheet';
import { SheetPlayProvider } from './sheet-play';

const character = (path: string): CharacterDraft => ({
  systemId: 'lantern-guild',
  level: 1,
  values: { nerve: 1, wit: 2, voice: 1 },
  choices: {},
  entries: [{ id: `lantern-guild:path:${path}` }],
});

function renderSheet(bundle: PluginBundle, path = 'warden', locale = Locale.English) {
  return render(
    <Providers locale={locale}>
      <PluginHostProvider createPluginHost={() => createTestPluginHost([bundle])}>
        <CompendiumPeekContext value={{ open: vi.fn(), campaignId: null }}>
          <AppCommandsProvider>
            <SheetPlayProvider
              value={{ isFrozen: false, change: vi.fn(), changeWithUndo: vi.fn(), changeCurrent: vi.fn() }}
            >
              <CharacterSheet pack={bundle.pack} pluginId={pluginKey(bundle.manifest)} character={character(path)} />
            </SheetPlayProvider>
          </AppCommandsProvider>
        </CompendiumPeekContext>
      </PluginHostProvider>
    </Providers>,
  );
}

function withSection(change: (section: SheetSection) => SheetSection, id: string): PluginBundle {
  const bundle = testBundle('lantern-guild');
  const sheet = bundle.pack.sheet!;
  const sections = sheet.sections.map((section) => (section.id === id ? change(section) : section));
  return { ...bundle, pack: { ...bundle.pack, sheet: { ...sheet, sections } } };
}

const rows = (region: HTMLElement) =>
  [...region.querySelectorAll('dt')].map((term) => [term.textContent, term.nextElementSibling?.textContent]);

describe('the senses and the training of a character', () => {
  it('lists one value per row with the unit at the value and links those with a rule', async () => {
    const { container } = renderSheet(testBundle('lantern-guild'));

    const senses = await screen.findByRole('region', { name: 'Senses' });
    expect(rows(senses)).toEqual([
      ['Dusk sight', '60 ft.'],
      ['Stone sense', '30 ft.'],
      ['Passive hearing', '11'],
      ['Passive nose', '10'],
    ]);
    expect(
      within(senses)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Dusk sight']);
    await expectNoAxeViolations(container);
  });

  it('converts a range before it moves the unit', async () => {
    renderSheet(testBundle('lantern-guild'), 'warden', Locale.German);

    const senses = await screen.findByRole('region', { name: 'Sinne' });
    expect(rows(senses).slice(0, 2)).toEqual([
      ['Dämmersicht', '18 m'],
      ['Steingespür', '9 m'],
    ]);
  });

  it('keeps the grid with the unit in the label in a section without the layout list', async () => {
    renderSheet(withSection((section) => ({ ...section, layout: 'grid' }), 'senses'));

    const senses = await screen.findByRole('region', { name: 'Senses' });
    expect(rows(senses)[0]).toEqual(['Dusk sight (ft.)', '60']);
  });

  it('links a flag with a rule', async () => {
    renderSheet(
      withSection(
        (section) => ({
          ...section,
          fields: [{ id: 'known', widget: 'value-list', bind: 'values.senses', flags: true }],
        }),
        'senses',
      ),
    );

    const senses = await screen.findByRole('region', { name: 'Senses' });
    expect(within(senses).getByRole('button', { name: 'Dusk sight (ft.)' })).toBeInTheDocument();
    expect(within(senses).getByText('Stone sense (ft.)')).toBeInTheDocument();
  });

  it('links the name of a card and keeps the name of its edit button', async () => {
    renderSheet(testBundle('lantern-guild'));

    const gifts = await screen.findByRole('region', { name: 'Gifts' });
    expect(within(gifts).getByRole('button', { name: 'Passive watchfulness' })).toBeInTheDocument();
    expect(within(gifts).getByRole('button', { name: 'Change Passive watchfulness' })).toBeInTheDocument();
    expect(gifts).toHaveTextContent(/Passive watchfulness\D*12/);
  });

  it.each([
    ['warden', ['Arms', 'Armour', 'Tongues'], ['Boathook', 'Lantern staff', 'Oilcloth coat', 'Harbour speech']],
    ['tinker', ['Arms', 'Tools'], ['Boathook', 'Pick set']],
  ])('groups the training of a %s and leaves out empty groups and other entries', async (path, groups, names) => {
    renderSheet(testBundle('lantern-guild'), path);

    const training = await screen.findByRole('region', { name: 'Training' });
    expect(
      within(training)
        .getAllByRole('list')
        .map((list) => list.getAttribute('aria-label')),
    ).toEqual(groups);
    expect(
      within(training)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(names);
  });
});
