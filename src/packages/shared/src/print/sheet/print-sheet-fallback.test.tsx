import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import type { CharacterPlay, LocalizedText, RollDescription, SheetSection } from '@lorewyrm/plugin-api';

import { MeasurementSystem } from '../../measures/measurement-system';
import { packFind } from '../../rule-engine/pack-find';
import { Providers } from '../../test/render-app';
import { testBundle } from '../../test/test-plugin-host';
import { PrintSheetFallback } from './print-sheet-fallback';

function printSections(
  sections: SheetSection[],
  values: Record<string, number>,
  rolls: RollDescription[],
  play?: CharacterPlay,
) {
  const { pack } = testBundle('lantern-guild');
  const content = {
    name: 'Lio Lantern',
    character: {
      systemId: 'lantern-guild',
      values,
      choices: {},
      entries: [{ id: 'lantern-guild:path:warden' }],
      play,
    },
    data: { stats: { values: {} }, rolls, hasFailed: false },
    find: packFind((id: string) => pack.entries.find((entry) => entry.id === id) ?? null, {}),
    isLocked: () => false,
    pack,
    localize: (text: LocalizedText) => text.en ?? '',
    measures: {
      system: MeasurementSystem.Imperial,
      text: (text: string) => text,
      labelled: <T,>(labelled: T) => labelled,
    },
    rechargeText: () => null,
  };

  render(
    <Providers>
      <PrintSheetFallback sections={sections} content={content} />
    </Providers>,
  );
  return screen.findByRole('region', { name: 'Character sheet' });
}

it('prints each entry of a grouped training once, in its group', async () => {
  const training = testBundle('lantern-guild').pack.sheet!.sections.filter(({ id }) => id === 'training');

  const sheet = await printSections(training, {}, []);

  expect(
    within(sheet)
      .getAllByRole('term')
      .map((term) => [term.textContent, term.nextElementSibling?.textContent]),
  ).toEqual([
    ['Arms', 'BoathookLantern staff'],
    ['Armour', 'Oilcloth coat'],
    ['Tongues', 'Harbour speech'],
  ]);
});

it('prints a card that names a roll as its value, without a button', async () => {
  const roll: RollDescription = { id: 'ready', type: 'check', modifier: 3, dice: '1d20+3', text: '1d20+3' };
  const section: SheetSection = {
    id: 'own',
    label: { en: 'Own' },
    fields: [{ id: 'ready', widget: 'number', bind: 'values.ready', roll: 'ready', label: { en: 'Readiness' } }],
  };

  const sheet = await printSections([section], { ready: 3 }, [roll]);

  expect(sheet).toHaveTextContent('Readiness3');
  expect(within(sheet).queryByRole('button')).not.toBeInTheDocument();
});

it('prints the details of a section by their own rule of hiding and nothing for the further names', async () => {
  const section: SheetSection = {
    id: 'person',
    label: { en: 'Person' },
    fields: [
      { id: 'faith', widget: 'text', label: { en: 'Faith' }, bind: 'data.details.faith', hideEmpty: true },
      { id: 'also', widget: 'aliases', label: { en: 'Further names' }, bind: 'aliases' },
    ],
  };

  const sheet = await printSections([section], {}, []);

  expect(sheet).not.toHaveTextContent('Faith');
  expect(sheet).not.toHaveTextContent('Further names');
});

it('prints the plain notes once and no note group', async () => {
  const scribblings = testBundle('salt-ledger').pack.sheet!.sections.filter(({ id }) => id === 'scribblings');

  const sheet = await printSections(scribblings, {}, [], { notes: 'Owes Vex', noteGroups: { debtors: 'Mira' } });

  expect(within(sheet).getAllByText('Owes Vex')).toHaveLength(1);
  expect(within(sheet).queryByText('Mira')).not.toBeInTheDocument();
});

it('prints the sign of a number that asks for it', async () => {
  const bind = 'values.nerve';
  const fields = [
    { id: 'signed', widget: 'number' as const, bind, label: { en: 'Bonus' }, signed: true },
    { id: 'plain', widget: 'number' as const, bind, label: { en: 'Score' } },
  ];

  const sheet = await printSections([{ id: 'gifts', label: { en: 'Gifts' }, fields }], { nerve: 2 }, []);

  expect(sheet).toHaveTextContent(/Bonus\+2Score2/);
});
