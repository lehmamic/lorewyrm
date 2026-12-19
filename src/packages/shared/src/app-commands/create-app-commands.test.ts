import { describe, expect, it, vi } from 'vitest';

import { type AppCommand, AppCommandEffect, AppCommandOrigin, AppCommandSection, noParameters } from './app-command';
import { AppCommandErrorKind } from './app-command-error';
import { createAppCommands } from './create-app-commands';

function command(overrides: Partial<AppCommand> = {}): AppCommand {
  return {
    id: 'test.run',
    title: 'Run',
    section: AppCommandSection.GoTo,
    effect: AppCommandEffect.Show,
    parameters: noParameters,
    isAvailable: true,
    run: vi.fn(),
    ...overrides,
  };
}

describe('createAppCommands', () => {
  it('lists registered commands until they are unregistered', () => {
    const commands = createAppCommands();
    const listener = vi.fn();
    commands.subscribe(listener);

    const unregister = commands.register([command()]);
    expect(commands.list().map(({ id }) => id)).toEqual(['test.run']);
    expect(commands.list()).toBe(commands.list());

    unregister();
    expect(commands.list()).toEqual([]);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('keeps the order when commands are registered again', () => {
    const commands = createAppCommands();
    const unregister = commands.register([command({ id: 'first' })]);
    commands.register([command({ id: 'second' })]);

    unregister();
    commands.register([command({ id: 'first' })]);

    expect(commands.list().map(({ id }) => id)).toEqual(['first', 'second']);
  });

  it('refuses a duplicate id and registers nothing of the batch', () => {
    const commands = createAppCommands();
    commands.register([command()]);

    expect(() => commands.register([command({ id: 'other' }), command()])).toThrow('test.run is already registered');
    expect(commands.list()).toHaveLength(1);
  });

  it('runs a command with its parameters', async () => {
    const commands = createAppCommands();
    const run = vi.fn();
    const parameters = {
      type: 'object' as const,
      properties: { name: { type: 'string' as const, title: 'Name' } },
      required: ['name'],
    };
    commands.register([command({ parameters, run })]);

    await commands.execute('test.run', { name: 'Harbour' });

    expect(run).toHaveBeenCalledWith({ name: 'Harbour' }, AppCommandOrigin.Person);

    await commands.execute('test.run', { name: 'Harbour' }, AppCommandOrigin.Agent);
    expect(run).toHaveBeenLastCalledWith({ name: 'Harbour' }, AppCommandOrigin.Agent);
  });

  it('rejects unknown and unavailable commands', async () => {
    const commands = createAppCommands();
    commands.register([command({ isAvailable: false })]);

    await expect(commands.execute('missing')).rejects.toMatchObject({ kind: AppCommandErrorKind.Unknown });
    await expect(commands.execute('test.run')).rejects.toMatchObject({ kind: AppCommandErrorKind.Unavailable });
  });

  it.each([
    [{}, 'required'],
    [{ theme: 'pink' }, 'one of'],
    [{ theme: 'dark', name: '' }, 'too short'],
    [{ theme: 'dark', name: 'Harbours' }, 'too long'],
    [{ theme: 'dark', extra: 'x' }, 'not a parameter'],
    [{ theme: 'dark', toString: 'x' }, 'not a parameter'],
    [{ theme: 1 }, 'a string'],
  ])('rejects the parameters %j', async (parameters, message) => {
    const commands = createAppCommands();
    const run = vi.fn();
    commands.register([
      command({
        run,
        parameters: {
          type: 'object',
          properties: {
            theme: { type: 'string', title: 'Theme', enum: ['dark', 'light'] },
            name: { type: 'string', title: 'Name', minLength: 1, maxLength: 7 },
          },
          required: ['theme'],
        },
      }),
    ]);

    await expect(commands.execute('test.run', parameters as never)).rejects.toMatchObject({
      kind: AppCommandErrorKind.InvalidParameters,
      message: expect.stringContaining(message),
    });
    expect(run).not.toHaveBeenCalled();
  });

  it('passes on the error of a command', async () => {
    const commands = createAppCommands();
    commands.register([command({ run: () => Promise.reject(new Error('offline')) })]);

    await expect(commands.execute('test.run')).rejects.toThrow('offline');
  });
});
