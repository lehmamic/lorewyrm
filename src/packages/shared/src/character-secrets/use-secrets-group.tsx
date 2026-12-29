import { useLingui } from '@lingui/react/macro';
import { useCallback, useEffect, useRef } from 'react';
import { graphql, useFragment } from 'react-relay';

import type { ExtraGroup } from '../character-sheet/extra-group';
import type { SheetSectionLevel } from '../character-sheet/sheet-section';
import { useDrafts } from '../details/use-text-drafts';
import { secretsSectionId } from '../routing/app-path';
import type { useSecretsGroup_character$key } from './__generated__/useSecretsGroup_character.graphql';
import { emptySecret, isSameSecret, newSecretId, type SecretContent } from './secret-content';
import { SecretList } from './secret-list';
import { useRefreshCharacterSecrets } from './use-refresh-character-secrets';

// Null when the viewer has no secret to read or write, so that nothing hints at one
export function useSecretsGroup(
  characterKey: useSecretsGroup_character$key,
  level: SheetSectionLevel,
): ExtraGroup | null {
  const { t } = useLingui();
  const { id, viewerIsOwner, currentCampaign, secrets } = useFragment(
    graphql`
      fragment useSecretsGroup_character on Character {
        id
        viewerIsOwner
        currentCampaign {
          campaignId
        }
        secrets {
          id
          title
          text
          isReleased
          viewerIsAuthor
          viewerCanRelease
        }
      }
    `,
    characterKey,
  );
  const editing = useDrafts<SecretContent>(isSameSecret);
  const { edit, cancel } = editing;
  const add = useCallback(() => edit(newSecretId, emptySecret), [edit]);
  const refresh = useRefreshCharacterSecrets();

  // Who reads a secret and who may share it depends on the campaign and on the player
  const readers = `${currentCampaign?.campaignId}:${viewerIsOwner}`;
  const loadedReaders = useRef(readers);
  useEffect(() => {
    if (loadedReaders.current !== readers) {
      loadedReaders.current = readers;
      refresh(id);
    }
  }, [id, readers, refresh]);

  const isHidden = !viewerIsOwner && secrets.length === 0;
  useEffect(() => {
    if (isHidden) {
      cancel(newSecretId);
    }
  }, [cancel, isHidden]);

  if (isHidden) {
    return null;
  }
  return {
    id: secretsSectionId,
    label: t`Secrets`,
    content: (
      <SecretList
        characterId={id}
        secrets={secrets}
        editing={editing}
        level={level}
        onAdd={viewerIsOwner ? add : undefined}
      />
    ),
    add: viewerIsOwner ? { title: t`Add secret`, run: add } : null,
  };
}
