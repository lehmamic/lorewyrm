import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';

import type { Entry, LocalizedText, PrintBlock, PrintPart } from '@lorewyrm/plugin-api';

import { MeasurementSystem } from '../../measures/measurement-system';
import { packFind } from '../../rule-engine/pack-find';
import { Providers } from '../../test/render-app';
import { testBundle } from '../../test/test-plugin-host';
import { entryItems, type PrintSheetContent } from './print-content';
import { printDensities } from './print-density';
import { PrintPartView } from './print-part';

const long = `Spins a ${'very long '.repeat(20)}rope.`;
const entries: Entry[] = [
  { id: 'demo:feature:rope', type: 'feature', name: { en: 'Rope' }, summary: { en: long } },
  { id: 'demo:feature:knot', type: 'feature', name: { en: 'Knot' }, description: { en: 'Ties a **knot**.' } },
  { id: 'demo:feature:shut', type: 'feature', name: { en: 'Shut' }, summary: { en: 'Secret.' } },
  { id: 'demo:feature:bare', type: 'feature', name: { en: 'Bare' } },
];
const content = {
  name: 'Lio',
  character: { systemId: 'demo', values: {}, choices: {}, entries: entries.map(({ id }) => ({ id })) },
  data: { stats: { values: {} }, rolls: [], hasFailed: false },
  find: packFind((id: string) => entries.find((entry) => entry.id === id) ?? null, {}),
  isLocked: (id: string) => id === 'demo:feature:shut',
  pack: testBundle('lantern-guild').pack,
  localize: (text: LocalizedText) => text.en ?? '',
  measures: {
    system: MeasurementSystem.Imperial,
    text: (text: string) => text,
    labelled: <T,>(labelled: T) => labelled,
  },
  rechargeText: () => null,
} satisfies PrintSheetContent;
const part: PrintPart = { kind: 'entries', bind: 'entries.feature' };

it('prints the short texts only where the part asks for them, and none of a closed entry', () => {
  expect(entryItems(part, content).map(({ text, detail }) => [text, detail])).toEqual(
    ['Rope', 'Knot', 'Shut', 'Bare'].map((name) => [name, undefined]),
  );
  expect(entryItems({ ...part, summaries: true }, content).map(({ text, detail }) => [text, detail])).toEqual([
    ['Rope', long],
    ['Knot', 'Ties a knot.'],
    ['Shut', undefined],
    ['Bare', undefined],
  ]);
});

it('shortens a short text at a word and counts the entries without room', async () => {
  const block = { id: 'features', width: 100, height: 40, x: 0, y: 0, parts: [part] } as unknown as PrintBlock;

  const { container } = render(
    <Providers>
      <PrintPartView
        partId="features-0"
        block={block}
        part={{ ...part, summaries: true }}
        content={content}
        scale={{ x: 1, y: 1, text: 1 }}
        basis={undefined}
        fit={{ kind: 'settled', density: printDensities.length - 1, shown: 1 }}
        isPlaced
        onFit={() => undefined}
      />
    </Providers>,
  );

  await screen.findByText(/more/);
  const [first, rest] = within(container.querySelector<HTMLElement>('[data-fit]')!).getAllByRole('listitem');
  expect(first).toHaveTextContent(/^Rope: Spins a( very| long)*…$/);
  expect(rest).toHaveTextContent('3');
});
