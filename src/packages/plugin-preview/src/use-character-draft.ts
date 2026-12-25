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

type Migrated = { id: string; revision: number; draft: CharacterDraft };

export type ShownDraft = { draft: CharacterDraft; isCurrent: boolean };

export function useCharacterDraft({ loaded, character, locale, createHost }: CharacterDraftInput): ShownDraft | null {
  const [migrated, setMigrated] = useState<Migrated | null>(null);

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
        setMigrated({ id, revision, draft: result });
      }
    };
    // Why: the observed host has already reported the failure.
    void migrate()
      .catch(() => undefined)
      .finally(() => host.dispose());

    return () => {
      isActive = false;
      host.dispose();
    };
  }, [character, createHost, loaded, locale]);

  if (!loaded || !character) {
    return null;
  }
  if (character.fromVersion === null) {
    return { draft: character.draft, isCurrent: true };
  }
  return migrated?.id === character.id
    ? { draft: migrated.draft, isCurrent: migrated.revision === loaded.revision }
    : null;
}
