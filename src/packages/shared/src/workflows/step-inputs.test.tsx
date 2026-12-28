import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { useStepInputsOf } from './step-inputs';

const kept = { choices: {}, entries: ['salt-ledger:kin:pitfolk'] };

describe('useStepInputsOf', () => {
  it('sends what a character had, also to a plugin without rule options', () => {
    const pack: PluginPack = { entries: [] };

    const { result } = renderHook(() => useStepInputsOf(pack, [], JSON.stringify(kept)));

    expect(result.current).toEqual({ kept });
  });
});
