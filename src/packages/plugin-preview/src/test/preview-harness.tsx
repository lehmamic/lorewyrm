import { join } from 'node:path';

import { act, render, waitFor } from '@testing-library/react';
import { expect, vi } from 'vitest';

import { type CharacterDraft, type PluginBundle, pluginKey, type PluginOperation } from '@lorewyrm/plugin-api';
import { createFakeHost, readPluginDirectory } from '@lorewyrm/plugin-api/testing';
import { repositoryRoot } from '@lorewyrm/plugin-api/testing/repository';
import type { PluginHost } from '@lorewyrm/shared/rule-engine';

import { PreviewApp } from '../preview-app';
import type { LoadedPackage, PluginProblem, PreviewCharacter, PreviewState, PreviewWindow } from '../protocol';

const directories = {
  mausritter: 'src/packages/plugin-api/fixtures/plugins/mausritter',
  'kite-yard': 'src/packages/plugin-api/fixtures/plugins/kite-yard',
  'lantern-guild': 'src/packages/plugin-api/fixtures/plugins/lantern-guild',
  'cinder-watch': 'src/packages/plugin-api/fixtures/plugins/cinder-watch',
  'dnd-2024': 'src/systems/dnd-2024',
  'shadowrun-6': 'src/packages/plugin-api/fixtures/plugins/shadowrun-6',
};

export type TestPlugin = keyof typeof directories;

const fighter: CharacterDraft = {
  systemId: 'dnd-2024',
  level: 1,
  values: { str: 16, dex: 14, con: 14, int: 8, wis: 12, cha: 10 },
  choices: {},
  entries: [{ id: 'dnd-2024:class:fighter' }],
};

export function fixturePackage(id: TestPlugin, changes: Partial<LoadedPackage> = {}): LoadedPackage {
  const { bundle, compendium, golden } = readPluginDirectory(join(repositoryRoot, directories[id]));
  const drafts = golden
    .filter(({ operation, expected }) => operation === 'deriveStats' && expected !== undefined)
    .map(({ input }) => input as CharacterDraft);

  return {
    revision: 1,
    bundle: { ...bundle, pack: { ...bundle.pack, entries: [...bundle.pack.entries, ...compendium] } },
    compendium: [{ originalLanguage: 'en', entries: compendium }],
    characters: [character('first', drafts[0] ?? fighter)],
    ...changes,
  };
}

export function character(id: string, draft: CharacterDraft, fromVersion: string | null = null): PreviewCharacter {
  return { id, label: `Character ${id}`, draft, fromVersion };
}

// Why: a test overrides single calls of another host, which must see the plugins that this one loaded.
const fake = createFakeHost();

// Why: jsdom has no worker.
export function nodePluginHost(overrides: Partial<PluginHost> = {}): PluginHost {
  const call = <T,>(pluginId: string, operation: PluginOperation, input: unknown, seed = 0, locale = 'en') =>
    Promise.resolve().then(() => fake.call(pluginId.split('@')[0]!, operation, input, { seed, locale }) as T);
  const unused = () => Promise.reject(new Error('not part of the character sheet'));

  return {
    load: (bundle: PluginBundle) => Promise.resolve().then(() => fake.load(bundle)),
    deriveStats: (pluginId, draft, options) => call(pluginId, 'deriveStats', draft, 0, options?.locale),
    resolveRoll: (pluginId, request, seed, options) => call(pluginId, 'resolveRoll', request, seed, options?.locale),
    describeRolls: (pluginId, request, options) => call(pluginId, 'describeRolls', request, 0, options?.locale),
    migrate: (pluginId, request, options) => call(pluginId, 'migrate', request, 0, options?.locale),
    describeOptions: (pluginId, request, options) => call(pluginId, 'describeOptions', request, 0, options?.locale),
    crafting: (pluginId, request, options) => call(pluginId, 'crafting', request, 0, options?.locale),
    holding: (pluginId, request, options) => call(pluginId, 'holding', request, 0, options?.locale),
    hazard: (pluginId, request, options) => call(pluginId, 'hazard', request, 0, options?.locale),
    additionTerms: (pluginId, request, options) => call(pluginId, 'additionTerms', request, 0, options?.locale),
    validateChoices: unused,
    difficulty: unused,
    options: (pluginId, request, options) => call(pluginId, 'options', request, 0, options?.locale),
    validateStep: (pluginId, request, options) => call(pluginId, 'validateStep', request, 0, options?.locale),
    readStatblock: unused,
    statblockChoices: unused,
    describeStatblock: unused,
    dispose: () => undefined,
    ...overrides,
  };
}

class CommandEvents {
  static open: CommandEvents[] = [];
  onopen: (() => void) | null = null;
  onmessage: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor() {
    CommandEvents.open.push(this);
  }

  close() {
    CommandEvents.open = CommandEvents.open.filter((events) => events !== this);
  }
}

export function previewReport() {
  return (window as PreviewWindow & Window).lorewyrmPreview;
}

export function buildOf(loaded: LoadedPackage): PreviewState {
  return { build: { kind: 'done' }, loaded };
}

type RenderPreview = { state: PreviewState; search?: string; host?: Partial<PluginHost> };

export async function renderPreview({ state, search = '?language=en', host }: RenderPreview) {
  let current = state;
  const problems: PluginProblem[] = [];
  CommandEvents.open = [];
  vi.stubGlobal('EventSource', CommandEvents);
  vi.stubGlobal('fetch', (path: string, init?: RequestInit) => {
    if (path === '/problems') {
      problems.push(JSON.parse(init!.body as string) as PluginProblem);
      return Promise.resolve(new Response(null, { status: 204 }));
    }
    return Promise.resolve(new Response(JSON.stringify(current)));
  });
  window.history.replaceState(null, '', `/${search}`);

  const view = render(<PreviewApp createPluginHost={() => nodePluginHost(host)} />);
  const send = async (next: PreviewState) => {
    current = next;
    await act(async () => CommandEvents.open.forEach((events) => events.onmessage?.()));
  };
  await waitFor(() => expect(CommandEvents.open).not.toHaveLength(0));
  await send(state);

  return {
    ...view,
    problems,
    send,
    disconnect: () => act(async () => CommandEvents.open.forEach((events) => events.onerror?.())),
    pluginKey: state.loaded && pluginKey(state.loaded.bundle.manifest),
  };
}
