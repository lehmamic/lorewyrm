import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type InputEvent, SteeringStore, takenOverMessage } from './steering-store';

const panel = document.createElement('aside');
const page = document.createElement('main');
const isAgentPanel = (element: Element) => element === panel;
const input = (changes: Partial<InputEvent> = {}): InputEvent => ({
  isTrusted: true,
  type: 'keydown',
  key: 'a',
  target: page,
  ...changes,
});

let store: SteeringStore;
const steers = (id = 's1') =>
  store
    .run(id, 'Open', () => Promise.resolve(true))
    .catch((error: Error) => error.message === takenOverMessage && false);

beforeEach(() => {
  store = new SteeringStore();
});

describe('SteeringStore', () => {
  afterEach(() => vi.useRealTimers());

  it('lets only the session steer that the person wrote to', async () => {
    expect(await steers()).toBe(false);
    store.inputInTerminal('s1', input({ key: 'Enter' }));
    expect(await steers()).toBe(true);
    expect(await steers('s2')).toBe(false);

    store.inputInTerminal('s2', input({ key: 'Enter' }));
    expect(await steers()).toBe(false);
    expect(await steers('s2')).toBe(true);
  });

  it.each([
    ['a modifier alone', input({ key: 'Shift' })],
    ['a made up event', input({ key: 'Enter', isTrusted: false })],
    ['a letter', input()],
    ['an arrow key', input({ key: 'ArrowUp' })],
    ['Cmd C', input({ key: 'c', metaKey: true } as Partial<InputEvent>)],
    ['a new line with Shift', input({ key: 'Enter', shiftKey: true })],
    ['a new line with Alt', input({ key: 'Enter', altKey: true })],
    ['Escape', input({ key: 'Escape' })],
    ['Ctrl C', input({ key: 'c', ctrlKey: true })],
  ])('does not start to steer through %s in the terminal', async (_, event) => {
    store.inputInTerminal('s1', event);
    expect(await steers()).toBe(false);
  });

  it.each([
    ['a click', input({ type: 'pointerdown', key: undefined }), false],
    ['a key', input(), false],
    ['Escape', input({ key: 'Escape' }), false],
    ['a modifier alone', input({ key: 'Meta' }), true],
    ['a made up event', input({ isTrusted: false }), true],
    ['a click in the agent panel', input({ type: 'pointerdown', key: undefined, target: panel }), true],
  ])('after %s in the app', async (_, event, expected) => {
    store.grant('s1');
    store.inputInApp(event, isAgentPanel);
    expect(await steers()).toBe(expected);
  });

  it('listens to the window until it is told to stop', () => {
    const target = new EventTarget();
    const heard = vi.spyOn(store, 'inputInApp');
    const stop = store.watch(target, isAgentPanel);
    target.dispatchEvent(new Event('pointerdown'));
    target.dispatchEvent(new Event('wheel'));
    stop();
    target.dispatchEvent(new Event('keydown'));

    expect(heard).toHaveBeenCalledOnce();
  });

  it('runs one command after the other and drops the rest when the person takes over', async () => {
    store.grant('s1');
    const order: string[] = [];
    let finish = () => {};
    const first = store.run('s1', 'First', async () => {
      order.push('first');
      await new Promise<void>((resolve) => (finish = resolve));
      return 'done';
    });
    const second = store.run('s1', 'Second', () => Promise.resolve(order.push('second')));
    await vi.waitFor(() => expect(store.snapshot().action).toBe('First'));

    store.takeOver();
    expect(store.snapshot()).toEqual({ sessionId: null, action: null });
    store.grant('s1');
    finish();

    await expect(first).resolves.toBe('done');
    await expect(second).rejects.toThrow(takenOverMessage);
    expect(order).toEqual(['first']);
  });

  it.each([
    ['Escape', input({ key: 'Escape' })],
    ['Ctrl C', input({ key: 'c', ctrlKey: true })],
  ])('drops waiting commands after %s in the terminal of the steering session', async (_, event) => {
    store.grant('s1');
    let finish = () => {};
    const first = store.run('s1', 'First', () => new Promise<void>((resolve) => (finish = resolve)));
    const second = store.run('s1', 'Second', () => Promise.resolve());
    await vi.waitFor(() => expect(store.snapshot().action).toBe('First'));

    store.inputInTerminal('s2', event);
    expect(store.snapshot().sessionId).toBe('s1');
    store.inputInTerminal('s1', event);
    finish();

    await first;
    await expect(second).rejects.toThrow(takenOverMessage);
  });

  it.each([
    ['a letter', input()],
    ['an interrupt made up by a script', input({ key: 'Escape', isTrusted: false })],
  ])('keeps the control after %s in the terminal', async (_, event) => {
    store.grant('s1');
    store.inputInTerminal('s1', event);
    expect(await steers()).toBe(true);
  });

  it('goes on after a command that failed', async () => {
    store.grant('s1');
    await expect(store.run('s1', 'Open', () => Promise.reject(new Error('no')))).rejects.toThrow('no');
    expect(await steers()).toBe(true);
  });

  it('shows the command a moment longer than it runs', async () => {
    vi.useFakeTimers();
    store.grant('s1');
    await store.run('s1', 'Open', () => Promise.resolve());
    expect(store.snapshot().action).toBe('Open');

    vi.advanceTimersByTime(2_500);
    expect(store.snapshot()).toEqual({ sessionId: 's1', action: null });
  });

  it('gives a starting session the control, unless the person does something meanwhile', async () => {
    store.expectSession().started('s1');
    expect(await steers()).toBe(true);

    const start = store.expectSession();
    expect(await steers()).toBe(false);
    store.inputInApp(input(), isAgentPanel);
    start.started('s2');
    expect(await steers('s2')).toBe(false);

    store.expectSession().started(null);
    expect(store.snapshot().sessionId).toBeNull();
  });
});
