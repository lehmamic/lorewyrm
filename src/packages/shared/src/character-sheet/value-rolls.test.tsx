import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { expectNoAxeViolations } from '@lorewyrm/design-system/testing';
import {
  type CharacterDraft,
  pluginKey,
  type RollDescription,
  type SheetField,
  type SheetSection,
} from '@lorewyrm/plugin-api';

import { AppCommandsProvider } from '../app-commands/app-commands-context';
import { Locale } from '../i18n/locale';
import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import { Providers } from '../test/render-app';
import { createTestPluginHost, testBundle } from '../test/test-plugin-host';
import { CharacterSheet } from './character-sheet';
import { mergePatch } from './merge-patch';
import { SheetPlayProvider } from './sheet-play';

const bundle = testBundle('dnd-2024');
const stored: CharacterDraft = {
  systemId: 'dnd-2024',
  values: { nerve: 14, readiness: 3, watch: 12 },
  choices: {},
  entries: [],
};
const advantage = { tone: 'favorable' as const, label: 'Advantage', short: 'A', reason: 'Alert' };
const valueOf = (character: CharacterDraft, key: string) =>
  Number(character.play?.overrides?.[key] ?? character.values[key]);
const signedText = (value: number) => (value < 0 ? `${value}` : `+${value}`);

function described(
  id: string,
  type: RollDescription['type'],
  modifier: number,
  more: Partial<RollDescription> = {},
): RollDescription {
  const dice = `1d20${signedText(modifier)}`;
  return { id, type, modifier, dice, text: dice, ...more };
}

function rollsOf(character: CharacterDraft): RollDescription[] {
  const nerve = Math.floor((valueOf(character, 'nerve') - 10) / 2);
  return [
    described('check-nerve', 'check', nerve),
    described('save-nerve', 'save', nerve + 1),
    described('skill-climb', 'check', -1, { label: 'Climbing', circumstance: advantage }),
    described('readiness', 'check', valueOf(character, 'readiness'), { circumstance: advantage }),
    { id: 'leap', type: 'check', label: 'Leap', dice: '1d6', text: '1d6, 30 ft.' },
    { id: 'balance', type: 'roll-under', label: 'Balance', dice: '1d20', text: '1d20 ≤ 14, 30 ft.' },
  ];
}

const nerve: SheetField = {
  id: 'nerve',
  widget: 'ability',
  bind: 'values.nerve',
  roll: 'check-nerve',
  rolls: ['save-nerve', 'skill-climb'],
  edit: 'override',
  label: { en: 'Nerve', de: 'Nerven' },
};
const readiness: SheetField = {
  id: 'readiness',
  widget: 'number',
  bind: 'values.readiness',
  roll: 'readiness',
  edit: 'override',
  label: { en: 'Readiness', de: 'Bereitschaft' },
};
const watch: SheetField = { id: 'watch', widget: 'number', bind: 'values.watch', label: { en: 'Watch', de: 'Wacht' } };

const sectionOf = (...fields: [SheetField, ...SheetField[]]): SheetSection => ({
  id: 'own',
  label: { en: 'Own' },
  fields,
});

type Options = { section?: SheetSection; locale?: Locale; canPlay?: boolean; isInHead?: boolean };

function Sheet({ section, canPlay, isInHead }: Required<Omit<Options, 'locale'>>) {
  const [character, setCharacter] = useState(stored);
  const change = (patch: Parameters<typeof mergePatch>[1]) =>
    setCharacter((before) => ({ ...before, play: mergePatch(before.play ?? {}, patch) }));
  const sheet = { sections: [section], ...(isInHead && { header: { core: [section.id] as [string] } }) };

  return (
    <SheetPlayProvider
      value={
        canPlay
          ? {
              isFrozen: false,
              change,
              changeCurrent: vi.fn(),
              changeWithUndo: ({ patch }) =>
                Promise.resolve(typeof patch !== 'function' && change(patch)).then(() => true),
            }
          : null
      }
    >
      <CharacterSheet pack={{ ...bundle.pack, sheet }} pluginId={pluginKey(bundle.manifest)} character={character} />
    </SheetPlayProvider>
  );
}

function renderSheet({
  section = sectionOf(nerve, readiness, watch),
  locale = Locale.English,
  canPlay = true,
  isInHead = false,
}: Options = {}) {
  const host = {
    deriveStats: (_: string, character: CharacterDraft) =>
      Promise.resolve({
        values: {
          nerve: valueOf(character, 'nerve'),
          nerveModifier: Math.floor((valueOf(character, 'nerve') - 10) / 2),
          readiness: valueOf(character, 'readiness'),
          watch: 12,
        },
      }),
    describeRolls: (_: string, { character }: { character?: CharacterDraft }) => Promise.resolve(rollsOf(character!)),
  };
  return render(
    <Providers locale={locale}>
      <PluginHostProvider createPluginHost={() => createTestPluginHost([bundle], host)}>
        <AppCommandsProvider>
          <Sheet section={section} canPlay={canPlay} isInHead={isInHead} />
        </AppCommandsProvider>
      </PluginHostProvider>
    </Providers>,
  );
}

function rollEvery(die: number) {
  vi.spyOn(crypto, 'getRandomValues').mockImplementation((buffer) => {
    (buffer as Uint32Array)[0] = die - 1;
    return buffer;
  });
}

const toasts = () => screen.getByRole('region', { name: /Notifications/ });
const button = (name: string) => screen.findByRole('button', { name });

describe('Rolls from the values of the sheet', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('names each button after its roll and the result after it', async () => {
    const user = userEvent.setup();
    rollEvery(11);
    const { container } = renderSheet();

    await user.click(await button('Roll Nerve check: 1d20+2'));
    expect(toasts()).toHaveTextContent('Nerve check 1d20+2: 13 · 11');
    await user.click(await button('Roll Nerve saving throw: 1d20+3'));
    expect(toasts()).toHaveTextContent('Nerve saving throw 1d20+3: 14 · 11');
    await user.click(await button('Roll Climbing: 1d20-1'));
    expect(toasts()).toHaveTextContent('Climbing 1d20-1: 10 · 11');
    await user.click(await button('Roll Readiness: 1d20+3'));
    expect(toasts()).toHaveTextContent('Readiness 1d20+3: 14 · 11');

    expect(screen.queryByRole('button', { name: /Roll Watch/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Advantage: Alert' })).toHaveLength(2);
    await expectNoAxeViolations(container);
  });

  it('names them in German', async () => {
    const user = userEvent.setup();
    rollEvery(11);
    renderSheet({ locale: Locale.German });

    await user.click(await button('Probe Nerven würfeln: 1W20+2'));
    expect(toasts()).toHaveTextContent('Probe Nerven 1W20+2: 13');
    expect(await button('Rettungswurf Nerven würfeln: 1W20+3')).toBeVisible();
    expect(await button('Bereitschaft würfeln: 1W20+3')).toBeVisible();
  });

  it('names the own roll of an ability a saving throw when it is one', async () => {
    renderSheet({ section: sectionOf({ ...nerve, roll: 'save-nerve', rolls: [] }) });

    expect(await button('Roll Nerve saving throw: 1d20+3')).toBeVisible();
  });

  it('converts the text of a roll without a modifier', async () => {
    renderSheet({
      section: sectionOf({ ...nerve, roll: 'leap', rolls: ['leap', 'balance'] }, { ...readiness, roll: 'leap' }),
      locale: Locale.German,
    });

    await button('Leap würfeln: 1W6, 9 m');
    const texts = screen.getAllByRole('button', { name: /würfeln/ }).map(({ textContent }) => textContent);
    expect(texts).toEqual(['1W6, 9 m', '1W6, 9 m', '1W6, 9 m']);
    expect(screen.getByText('1W20 ≤ 14, 9 m')).toBeVisible();
  });

  it('keeps the score as text and rolls instead of showing the modifier', async () => {
    renderSheet();

    const ability = await screen.findByRole('group', { name: 'Nerve' });
    await button('Roll Nerve check: 1d20+2');
    expect(within(ability).getByText('Score 14')).toBeVisible();
    expect(within(ability).queryByText('+2', { ignore: 'button' })).not.toBeInTheDocument();
  });

  it('rolls without opening the editor of a card and opens it without rolling', async () => {
    const user = userEvent.setup();
    renderSheet({ section: sectionOf(readiness) });

    await user.click(await button('Change Readiness'));
    expect(await screen.findByRole('dialog', { name: 'Change Readiness' })).toBeVisible();
    expect(toasts()).not.toHaveTextContent('1d20+3');
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Advantage: Alert' }));
    expect(await screen.findByRole('dialog', { name: 'Advantage' })).toHaveTextContent('Alert');
    expect(screen.queryByRole('dialog', { name: 'Change Readiness' })).not.toBeInTheDocument();
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: 'Roll Readiness: 1d20+3' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('rolls the value changed by hand next', async () => {
    const user = userEvent.setup();
    renderSheet();

    await user.click(await button('Change Readiness'));
    const dialog = await screen.findByRole('dialog', { name: 'Change Readiness' });
    const input = within(dialog).getByRole('spinbutton', { name: 'Readiness' });
    await user.clear(input);
    await user.type(input, '12');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));

    expect(await button('Roll Readiness: 1d20+12')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Roll Readiness: 1d20+3' })).not.toBeInTheDocument();
    expect(screen.getByText('Changed by hand', { exact: false })).toBeVisible();

    await user.click(screen.getByRole('button', { name: 'Change Nerve' }));
    const ability = await screen.findByRole('dialog', { name: 'Change Nerve' });
    await user.clear(within(ability).getByRole('spinbutton', { name: 'Nerve' }));
    await user.type(within(ability).getByRole('spinbutton', { name: 'Nerve' }), '18');
    await user.click(within(ability).getByRole('button', { name: 'Save' }));

    expect(await button('Roll Nerve check: 1d20+4')).toBeVisible();
    expect(await button('Roll Nerve saving throw: 1d20+5')).toBeVisible();
  });

  it('offers the rolls on a sheet that nothing can change', async () => {
    renderSheet({ canPlay: false });

    expect(await button('Roll Readiness: 1d20+3')).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Change/ })).not.toBeInTheDocument();
  });

  it('rolls a card in the head of a sheet that has no other rolls', async () => {
    renderSheet({ section: sectionOf(readiness), isInHead: true });

    expect(await button('Roll Readiness: 1d20+3')).toBeVisible();
  });
});
