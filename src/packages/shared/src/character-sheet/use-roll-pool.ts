import { useState } from 'react';

import type { CharacterDraft, Roll, RollResult } from '@lorewyrm/plugin-api';

import { useErrorToast } from '../feedback/use-error-toast';
import { useLocale } from '../i18n/locale-provider';
import { usePluginHost } from '../rule-engine/plugin-host-context';
import { randomSeed } from '../rule-engine/random-seed';
import { useRuleEntries } from '../rule-engine/rule-entries/rule-entries-context';

export function useRollPool(pluginId: string, character: CharacterDraft) {
  const host = usePluginHost();
  const { locale } = useLocale();
  const entries = useRuleEntries() ?? undefined;
  const showError = useErrorToast();
  const [result, setResult] = useState<RollResult | null>(null);
  const [isRolling, setIsRolling] = useState(false);

  const roll = async (action: Roll) => {
    setIsRolling(true);
    try {
      setResult(await host.resolveRoll(pluginId, { roll: action, character }, randomSeed(), { locale, entries }));
    } catch (error) {
      showError(error);
    } finally {
      setIsRolling(false);
    }
  };

  return { result, isRolling, roll };
}
