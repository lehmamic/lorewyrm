import { describe, expect, it, vi } from 'vitest';

import {
  type AppCommand,
  AppCommandEffect,
  AppCommandErrorKind,
  AppCommandGroup,
  AppCommandSearchKind,
  AppCommandSection,
  createAppCommands,
  noParameters,
} from '../app-commands';
import { ViewKind } from '../routing/view-kind';
import { createAppSteering, maxSteeringHits } from './create-app-steering';

function command(id: string, overrides: Partial<AppCommand> = {}): AppCommand {
  return {
    id,
    title: id,
    section: AppCommandSection.GoTo,
    effect: AppCommandEffect.Show,
    parameters: noParameters,
    isAvailable: true,
    run: vi.fn(),
    ...overrides,
  };
}

const hit = (title: string) => ({ key: title, title, icon: 'icon', parameters: { id: title } });
const listSearch = (...titles: string[]) => ({
  kind: AppCommandSearchKind.List,
  group: AppCommandGroup.World,
  load: () => Promise.resolve(titles.map(hit)),
});

function setUp(commands: AppCommand[], { hasUnsavedInput = false } = {}) {
  const appCommands = createAppCommands();
  appCommands.register(commands);

  return createAppSteering({
    appCommands,
    allows: ({ effect, section }) => effect !== AppCommandEffect.Change && section !== AppCommandSection.Agent,
    view: () => ({
      kind: ViewKind.App,
      campaignId: null,
      worldId: null,
      entityId: null,
      title: null,
      openEntry: null,
      hasUnsavedInput,
    }),
  });
}

describe('createAppSteering', () => {
  it('lists what is available and allowed, as plain data', () => {
    const steering = setUp([
      command('open', { icon: 'icon', search: listSearch() }),
      command('hidden', { isAvailable: false }),
      command('create', { effect: AppCommandEffect.Change }),
      command('ask', { section: AppCommandSection.Agent }),
      command('next', { effect: AppCommandEffect.Play }),
    ]);

    expect(steering.list()).toEqual([
      { id: 'open', title: 'open', parameters: noParameters, isSearchable: true },
      { id: 'next', title: 'next', parameters: noParameters, isSearchable: false },
    ]);
    expect(structuredClone(steering.list())).toEqual(steering.list());
  });

  it('runs a command in the name of the agent', async () => {
    const run = vi.fn();
    await setUp([command('open', { run })]).run('open');

    expect(run).toHaveBeenCalledExactlyOnceWith({}, 'agent');
  });

  it('refuses a command that is not for the agent, also by its id', async () => {
    const run = vi.fn();
    const steering = setUp([
      command('create', { effect: AppCommandEffect.Change, run }),
      command('ask', { section: AppCommandSection.Agent, run }),
    ]);

    for (const id of ['create', 'ask']) {
      await expect(steering.run(id)).rejects.toMatchObject({ kind: AppCommandErrorKind.NotAllowed });
      await expect(steering.search('', id)).rejects.toMatchObject({ kind: AppCommandErrorKind.NotAllowed });
    }
    await expect(steering.run('missing')).rejects.toMatchObject({ kind: AppCommandErrorKind.Unknown });
    expect(run).not.toHaveBeenCalled();
  });

  it('searches lists and sources, best hit first, and survives a source that fails', async () => {
    const find = vi.fn(() => Promise.resolve({ hits: [hit('Ember Dart')], total: 130 }));
    const steering = setUp([
      command('list', { search: listSearch('Old Harbour', 'Harbour', 'Tower') }),
      command('query', { search: { kind: AppCommandSearchKind.Query, group: AppCommandGroup.Compendium, find } }),
      command('broken', {
        search: { ...listSearch(), load: () => Promise.reject(new Error('offline')) },
      }),
    ]);

    const { hits, total, hasFailed } = await steering.search(' harbour ');

    expect(find).toHaveBeenCalledWith('harbour');
    expect(hits).toEqual([
      { commandId: 'list', title: 'Harbour', description: undefined, parameters: { id: 'Harbour' } },
      { commandId: 'list', title: 'Old Harbour', description: undefined, parameters: { id: 'Old Harbour' } },
      { commandId: 'query', title: 'Ember Dart', description: undefined, parameters: { id: 'Ember Dart' } },
    ]);
    expect(total).toBe(132);
    expect(hasFailed).toBe(true);
    expect((await steering.search('harbour', 'list')).hasFailed).toBe(false);
  });

  it('limits the hits and says how many there are', async () => {
    const titles = Array.from({ length: 50 }, (_, index) => `Article ${index}`);

    const { hits, total } = await setUp([command('list', { search: listSearch(...titles) })]).search('');

    expect(hits).toHaveLength(maxSteeringHits);
    expect(total).toBe(50);
  });

  it('stays on the page while an editor has unsaved input', async () => {
    const run = vi.fn();
    const steering = setUp([command('open', { run }), command('message', { run, section: AppCommandSection.Page })], {
      hasUnsavedInput: true,
    });

    await expect(steering.run('open')).rejects.toMatchObject({ kind: AppCommandErrorKind.UnsavedInput });
    expect(run).not.toHaveBeenCalled();
    await steering.run('message');
    expect(run).toHaveBeenCalledOnce();
  });
});
