import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import type { LocalizedText } from '@lorewyrm/plugin-api';

import { MeasurementSystem } from '../../measures/measurement-system';
import { Providers } from '../../test/render-app';
import { testBundle } from '../../test/test-plugin-host';
import { PrintSheetFallback } from './print-sheet-fallback';

it('prints each entry of a grouped training once, in its group', async () => {
  const { pack } = testBundle('lantern-guild');
  const training = pack.sheet!.sections.filter(({ id }) => id === 'training');
  const content = {
    name: 'Lio Lantern',
    character: {
      systemId: 'lantern-guild',
      values: {},
      choices: {},
      entries: [{ id: 'lantern-guild:path:warden' }],
    },
    data: { stats: { values: {} }, rolls: [], hasFailed: false },
    find: (id: string) => pack.entries.find((entry) => entry.id === id) ?? null,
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
      <PrintSheetFallback sections={training} content={content} />
    </Providers>,
  );

  const sheet = await screen.findByRole('region', { name: 'Character sheet' });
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
