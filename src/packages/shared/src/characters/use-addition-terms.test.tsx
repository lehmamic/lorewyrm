import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';

import type { AdditionKind, AdditionTerms, CharacterDraft } from '@lorewyrm/plugin-api';

import { PluginHostProvider } from '../rule-engine/plugin-host-context';
import { OfferStatus } from '../rule-engine/rule-entries/use-offered-entries';
import { Providers } from '../test/render-app';
import { createTestPluginHost } from '../test/test-plugin-host';
import { useEntryTerms, useOfferedKinds } from './use-addition-terms';

const chant: AdditionKind = { id: 'chant', label: { en: 'Chant' }, from: { types: ['chant'] }, terms: true };
const tongue: AdditionKind = { id: 'tongue', label: { en: 'Tongue' }, from: { types: ['tongue'] } };
const kinds = [chant, tongue];
const hum = 'test:chant:hum';
const offersKind: AdditionTerms = { offered: true, entries: {} };
const offered: AdditionTerms = {
  offered: true,
  entries: { [hum]: { ways: [{ id: 'elder', label: 'From an elder' }] } },
};

const characterAt = (level: number) =>
  ({ systemId: 'test', level, values: {}, choices: {}, entries: [] }) as CharacterDraft;

type Answer = () => Promise<AdditionTerms>;

function wrapperAnswering(answers: Answer[]) {
  const additionTerms = () => answers.shift()!();
  return ({ children }: { children: ReactNode }) => (
    <Providers>
      <PluginHostProvider createPluginHost={() => createTestPluginHost({ additionTerms })}>
        {children}
      </PluginHostProvider>
    </Providers>
  );
}

const never: Answer = () => new Promise(() => undefined);

describe('the kinds the plugin offers', () => {
  it('keeps a kind while the plugin is asked again for a changed character', async () => {
    const wrapper = wrapperAnswering([() => Promise.resolve(offersKind), never]);
    const { result, rerender } = renderHook(({ character }) => useOfferedKinds('test@1.0.0', character, kinds), {
      wrapper,
      initialProps: { character: characterAt(1) },
    });
    await waitFor(() => expect(result.current.kinds).toEqual([chant, tongue]));

    rerender({ character: characterAt(2) });

    expect(result.current.kinds).toEqual([chant, tongue]);
  });

  it('names a kind whose plugin call failed and asks again on retry', async () => {
    const wrapper = wrapperAnswering([() => Promise.reject(new Error('broken')), () => Promise.resolve(offersKind)]);
    const character = characterAt(1);
    const { result } = renderHook(() => useOfferedKinds('test@1.0.0', character, kinds), { wrapper });
    await waitFor(() => expect(result.current.failed).toEqual([chant]));
    expect(result.current.kinds).toEqual([tongue]);

    act(() => result.current.retry());

    await waitFor(() => expect(result.current.kinds).toEqual([chant, tongue]));
    expect(result.current.failed).toEqual([]);
  });
});

describe('the terms of entries', () => {
  it('keeps the terms while the plugin is asked again for a changed character', async () => {
    const wrapper = wrapperAnswering([() => Promise.resolve(offered), never]);
    const { result, rerender } = renderHook(({ character }) => useEntryTerms('test@1.0.0', character, chant, [hum]), {
      wrapper,
      initialProps: { character: characterAt(1) },
    });
    await waitFor(() => expect(result.current.status).toBe(OfferStatus.Ready));

    rerender({ character: characterAt(2) });

    expect(result.current).toMatchObject({ status: OfferStatus.Ready, terms: offered.entries });
  });
});
