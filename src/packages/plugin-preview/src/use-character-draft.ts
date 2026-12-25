import { useEffect, useState } from 'react';

import { type CharacterDraft, pluginKey } from '@lorewyrm/plugin-api';
import { createLocalRuleEntries, type Locale } from '@lorewyrm/shared/character-sheet';
import type { PluginHost } from '@lorewyrm/shared/rule-engine';

import type { LoadedPackage, PreviewCharacter } from './protocol';

type CharacterDraftInput = {
  loaded: LoadedPackage | null;
  character: PreviewCharacter | null;
  locale: Locale;
  createHost: (revision: number) => PluginHost;
};

// loaded is the build that the draft belongs to, which can be older than the newest one.
export type ShownDraft = { loaded: LoadedPackage; draft: CharacterDraft };

type LastDraft = ShownDraft & { id: string };

export function useCharacterDraft({ loaded, character, locale, createHost }: CharacterDraftInput): ShownDraft | null {
  const [last, setLast] = useState<LastDraft | null>(null);

  useEffect(() => {
    if (!loaded || !character || character.fromVersion === null) {
      return;
    }
    const { bundle, compendium, revision } = loaded;
    const { id, draft, fromVersion } = character;
    const host = createHost(revision);
    let isActive = true;
    const migrate = async () => {
      await host.load(bundle);
      const entries = createLocalRuleEntries({ pack: bundle.pack, compendium, locale });
      const result = await host.migrate(
        pluginKey(bundle.manifest),
        { character: draft, fromVersion },
        { locale, entries },
      );
      if (isActive) {
        setLast({ id, loaded, draft: result });
      }
    };
    // Why: the observed host has already reported the failure.
    migrate().catch(() => undefined);

    return () => {
      isActive = false;
      host.dispose();
    };
  }, [character, createHost, loaded, locale]);

  if (!loaded || !character) {
    return null;
  }
  if (character.fromVersion === null) {
    const current = { id: character.id, loaded, draft: character.draft };
    // Why: the next build may have to migrate this character, and shows this draft until then.
    if (last?.id !== current.id || last.loaded !== loaded) {
      setLast(current);
    }
    return current;
  }
  return last?.id === character.id ? last : null;
}
