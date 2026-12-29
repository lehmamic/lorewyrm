import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useMemo, useState } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';

import { ThemeProvider, Toaster } from '@lorewyrm/design-system';
import { type CharacterDraft, type PluginBundle, pluginKey } from '@lorewyrm/plugin-api';

import { createTestPluginHost, testBundleWithPackEntries } from '../test/test-plugin-host';
import {
  AppCommandsProvider,
  CharacterSheet,
  createLocalRuleEntries,
  Locale,
  type LocalEntries,
  LocaleProvider,
  type Platform,
  PlatformProvider,
  PluginHostProvider,
  RuleEntriesContext,
  SheetPlayProvider,
  useLocale,
  useLocalSheetPlay,
} from './index';

const fighter: CharacterDraft = {
  systemId: 'dnd-2024',
  level: 1,
  values: { str: 16, dex: 14, con: 14, int: 8, wis: 12, cha: 10 },
  choices: {},
  entries: [{ id: 'dnd-2024:class:fighter' }],
};

const compendium: LocalEntries[] = [
  {
    originalLanguage: 'en',
    entries: [{ id: 'dnd-2024:item:fen-lantern', type: 'item', name: { en: 'Fen Lantern' } }],
  },
];

function memoryPlatform(): Platform {
  const stored = new Map<string, string>();
  const unavailable = () => Promise.reject(new Error('not available'));
  return {
    storage: {
      get: (key) => stored.get(key) ?? null,
      set: (key, value) => void stored.set(key, value),
      remove: (key) => void stored.delete(key),
    },
    files: { pick: unavailable, save: unavailable },
    notifications: { permission: () => 'denied', requestPermission: unavailable, notify: () => undefined },
    links: { copy: unavailable },
    studioDownloadUrl: null,
    clientUpdate: { reload: () => undefined },
    asksBeforeClosing: false,
  };
}

function LocalSheet({ bundle }: { bundle: PluginBundle }) {
  const { locale } = useLocale();
  const { values, play } = useLocalSheetPlay({ initial: fighter.play ?? {} });
  const character = useMemo(() => ({ ...fighter, play: values }), [values]);
  const entries = useMemo(
    () => createLocalRuleEntries({ pack: bundle.pack, compendium, locale }),
    [bundle.pack, locale],
  );
  const pluginId = pluginKey(bundle.manifest);
  const [shownTabs, setShownTabs] = useState<string[]>([]);

  return (
    <RuleEntriesContext value={entries}>
      <SheetPlayProvider value={play}>
        <CharacterSheet pack={bundle.pack} pluginId={pluginId} character={character} onTabsShown={setShownTabs} />
      </SheetPlayProvider>
      <output aria-label="Tabs">{shownTabs.join(' ')}</output>
    </RuleEntriesContext>
  );
}

function RestartableSheet({ bundle }: { bundle: PluginBundle }) {
  const [start, setStart] = useState(0);

  return (
    <>
      <LocalSheet key={start} bundle={bundle} />
      <button onClick={() => setStart(start + 1)}>Start again</button>
    </>
  );
}

function renderLocalSheet() {
  const bundle = testBundleWithPackEntries('dnd-2024');
  const platform = memoryPlatform();
  const router = createMemoryRouter([
    {
      path: '/',
      element: (
        <PluginHostProvider createPluginHost={() => createTestPluginHost([bundle])}>
          <AppCommandsProvider>
            <RestartableSheet bundle={bundle} />
          </AppCommandsProvider>
        </PluginHostProvider>
      ),
    },
  ]);

  return render(
    <PlatformProvider platform={platform}>
      <ThemeProvider storageKey="theme">
        <LocaleProvider initial={Locale.English}>
          <RouterProvider router={router} />
          <Toaster regionLabel="Notifications" closeLabel="Dismiss" />
        </LocaleProvider>
      </ThemeProvider>
    </PlatformProvider>,
  );
}

describe('CharacterSheet with local sources', () => {
  it('plays without a server: takes damage, adds a compendium item, undoes and starts again', async () => {
    const user = userEvent.setup();
    renderLocalSheet();
    const amount = await screen.findByRole('spinbutton', { name: 'Amount' });
    const tabs = screen.getAllByRole('tab').map((tab) => tab.textContent);
    const full = screen.getByRole('progressbar', { name: /Hit Points/ }).getAttribute('aria-valuenow');

    expect(screen.getByRole('status', { name: 'Tabs' }).textContent.split(' ')).toHaveLength(tabs.length);

    await user.type(amount, '3');
    await user.tab();
    await user.click(screen.getByRole('button', { name: 'Damage' }));
    expect(screen.getByRole('progressbar', { name: /Hit Points/ })).toHaveAttribute(
      'aria-valuenow',
      String(Number(full) - 3),
    );

    await user.click(screen.getByRole('button', { name: 'Start again' }));
    expect(await screen.findByRole('progressbar', { name: /Hit Points/ })).toHaveAttribute('aria-valuenow', full);

    await user.click(screen.getByRole('tab', { name: 'Inventory' }));
    await user.click(screen.getByRole('button', { name: 'Add an item' }));
    await user.keyboard('Fen Lantern');
    await user.click(await screen.findByRole('option', { name: /Fen Lantern/ }));
    const items = await screen.findByRole('table', { name: 'Equipment' });
    expect(items).toHaveTextContent('Fen Lantern');

    await user.click(within(items).getByRole('button', { name: 'Remove Fen Lantern' }));
    expect(screen.queryByRole('button', { name: 'Remove Fen Lantern' })).not.toBeInTheDocument();
    // Why: Radix lets clicks through to its toasts only one effect after the first one shows.
    await waitFor(() => user.click(screen.getByRole('button', { name: 'Undo' })));
    expect(await screen.findByRole('button', { name: 'Remove Fen Lantern' })).toBeInTheDocument();
  });
});
