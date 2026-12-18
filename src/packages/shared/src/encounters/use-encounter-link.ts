import { useCallback } from 'react';

import { useLocale } from '../i18n/locale-provider';
import { EncounterLinkKind } from './encounter-link';
import { useLinkEncounterToSceneMutation } from './use-link-encounter-to-scene-mutation';
import { useLinkEncounterToSessionMutation } from './use-link-encounter-to-session-mutation';

export function useEncounterLink(kind: EncounterLinkKind) {
  const { locale } = useLocale();
  const { execute: linkToScene, isProcessing: isLinkingScene } = useLinkEncounterToSceneMutation();
  const { execute: linkToSession, isProcessing: isLinkingSession } = useLinkEncounterToSessionMutation();

  const link = useCallback(
    (encounterId: string, targetId: string | null): Promise<unknown> =>
      kind === EncounterLinkKind.Scene
        ? linkToScene({ input: { id: encounterId, sceneId: targetId }, locale })
        : linkToSession({ input: { id: encounterId, sessionId: targetId }, locale }),
    [kind, linkToScene, linkToSession, locale],
  );

  return { link, isProcessing: isLinkingScene || isLinkingSession };
}
