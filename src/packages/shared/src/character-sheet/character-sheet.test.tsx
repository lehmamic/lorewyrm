import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { expectNoAxeViolations } from '@dm-tool/design-system/testing';
import { type CharacterDraft, type Entry, type PluginBundle, pluginKey, type SheetField } from '@dm-tool/system-api';

import { Locale } from '../i18n/locale';
import type { PluginHost } from '../rule-engine/plugin-host';
import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import { Providers } from '../test/render-app';
import { createTestPluginHost, testBundle } from '../test/test-plugin-host';
import { CharacterSheet } from './character-sheet';

const fighter: CharacterDraft = {
  systemId: 'dnd-2024',
  level: 1,
  values: { str: 16, dex: 14, con: 14, int: 8, wis: 12, cha: 10 },
  choices: {},
  entries: [{ id: 'dnd-2024:class:fighter' }, { id: 'dnd-2024:armor:chain-mail', as: 'equipped' }],
};
const mouse: CharacterDraft = {
  systemId: 'mausritter',
  values: { str: 9, dex: 8, wil: 7, hp: 4 },
  choices: {},
  entries: [
    { id: 'mausritter:body:mouse' },
    { id: 'mausritter:item:heavy-weapon', slot: 'paws' },
    { id: 'mausritter:item:torch', slot: 'paws' },
  ],
};
const runner: CharacterDraft = {
  systemId: 'shadowrun-6',
  values: { body: 4, agility: 5, reaction: 3, strength: 3, willpower: 3, firearms: 4, physicalDamage: 2 },
  choices: {},
  entries: [],
};

function renderSheet(
  bundle: PluginBundle,
  character: CharacterDraft,
  { locale = Locale.English, host }: { locale?: Locale; host?: Partial<PluginHost> } = {},
) {
  return render(
    <Providers locale={locale}>
      <PluginHostProvider createPluginHost={() => createTestPluginHost([bundle], host)}>
        <CharacterSheet pack={bundle.pack} pluginId={pluginKey(bundle.manifest)} character={character} />
      </PluginHostProvider>
    </Providers>,
  );
}

function withFields(bundle: PluginBundle, fields: unknown[]): PluginBundle {
  const section = { id: 'own', label: { en: 'Own' }, fields: fields as [SheetField, ...SheetField[]] };
  return { ...bundle, pack: { ...bundle.pack, sheet: { sections: [section] } } };
}

describe('CharacterSheet', () => {
  it('shows the D&D sheet and switches its tabs with the keyboard', async () => {
    const user = userEvent.setup();
    const { container } = renderSheet(testBundle('dnd-2024'), fighter);

    expect(await screen.findByRole('region', { name: 'Overview' })).toHaveTextContent(/Armor Class\D*16/);
    expect(screen.getByRole('region', { name: 'Ability Scores' })).toHaveTextContent('+3');
    expect(screen.getByRole('region', { name: 'Passive Values' })).toHaveTextContent('Perception');
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('tab', { name: 'Actions' }));
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Skills and Saves' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('region', { name: 'Saving Throws' })).toHaveTextContent(/1d20\+5/);
    expect(screen.getByRole('region', { name: 'Skill Checks' })).toBeInTheDocument();

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Inventory' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('list', { name: 'Items' })).toHaveTextContent('Chain Mail · Equipped');

    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Notes' })).toHaveAttribute('aria-selected', 'true');
  });

  it('shows the label of a chosen detail and leaves out weapons known only by their mastery', async () => {
    const user = userEvent.setup();
    const bundle = testBundle('dnd-2024');
    const weapon = (id: string): Entry => ({ id: `dnd-2024:weapon:${id}`, type: 'weapon', name: { en: id } });
    const training: Entry = {
      id: 'dnd-2024:feat:drill',
      type: 'feat',
      name: { en: 'Drill' },
      grants: [{ type: 'entry', entry: 'dnd-2024:weapon:test-pike', as: 'mastery' }],
    };
    renderSheet(
      {
        ...bundle,
        pack: { ...bundle.pack, entries: [...bundle.pack.entries, training, weapon('test-pike'), weapon('test-club')] },
      },
      {
        ...fighter,
        entries: [...fighter.entries, { id: training.id }, { id: 'dnd-2024:weapon:test-club' }],
        data: { details: { alignment: 'lawful-good' } },
      },
    );

    await user.click(await screen.findByRole('tab', { name: 'Inventory' }));
    const weapons = screen.getByRole('list', { name: 'Items' });
    expect(weapons).toHaveTextContent('test-club');
    expect(weapons).not.toHaveTextContent('test-pike');
    await user.click(screen.getByRole('tab', { name: 'Background' }));
    expect(screen.getByText('Lawful Good')).toBeInTheDocument();
  });

  it('shows the labels in German', async () => {
    renderSheet(testBundle('dnd-2024'), fighter, { locale: Locale.German });

    expect(await screen.findByRole('tab', { name: 'Fertigkeiten und Rettungswürfe' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Übersicht' })).toBeInTheDocument();
  });

  it('shows the slots of a mouse and marks overfull ones', async () => {
    const { container } = renderSheet(testBundle('mausritter'), mouse);

    const slots = await screen.findByRole('group', { name: 'Slots' });
    expect(within(slots).getByText('3 of 2')).toBeInTheDocument();
    expect(within(slots).getByText('Heavy weapon')).toBeInTheDocument();
    expect(screen.getByText('encumbered')).toBeInTheDocument();
    await expectNoAxeViolations(container);
  });

  it('shows monitors and rolls a pool', async () => {
    const user = userEvent.setup();
    const { container } = renderSheet(testBundle('shadowrun-6'), runner);

    expect(await screen.findByRole('img', { name: /Physical damage: 2 of \d+/ })).toBeInTheDocument();
    await expectNoAxeViolations(container);

    await user.click(screen.getByRole('tab', { name: 'Combat' }));
    const pool = screen.getByRole('group', { name: 'Firearms' });
    expect(pool).toHaveTextContent('9 dice');
    await user.click(within(pool).getByRole('button', { name: /Roll/ }));
    expect(await within(pool).findByText(/^\d+ hits?$/)).toBeInTheDocument();
  });

  it('shows a dash for a missing value and skips an unknown widget', async () => {
    const bundle = withFields(testBundle('dnd-2024'), [
      { id: 'missing', widget: 'number', bind: 'values.unknownKey' },
      { id: 'future', widget: 'hologram', bind: 'values.str', label: { en: 'Hologram' } },
    ]);
    renderSheet(bundle, fighter);

    const section = await screen.findByRole('region', { name: 'Own' });
    expect(section).toHaveTextContent('unknownKey');
    expect(section).toHaveTextContent('—');
    expect(section).not.toHaveTextContent('Hologram');
  });

  it('keeps the sheet when the plugin fails', async () => {
    const { container } = renderSheet(testBundle('dnd-2024'), { ...fighter, entries: [] });

    expect(await screen.findByRole('alert')).toHaveTextContent('could not calculate this character');
    expect(screen.getByRole('region', { name: 'Ability Scores' })).toHaveTextContent('16');
    await expectNoAxeViolations(container);
  });
});
