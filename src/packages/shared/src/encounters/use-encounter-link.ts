import { useCallback } from 'react';

import { useLocale } from '../i18n/locale-provider';
import { EncounterLinkKind } from './encounter-link';
import { useLinkEncounterToSessionMutation } from './use-link-encounter-to-session-mutation';
import { useSetEncounterSceneMutation } from './use-set-encounter-scene-mutation';

// An encounter has several scenes and one session: linking a session takes the place of the one before
export function useEncounterLink(kind: EncounterLinkKind) {
  const { locale } = useLocale();
  const { execute: setScene, isProcessing: isSettingScene } = useSetEncounterSceneMutation();
  const { execute: linkToSession, isProcessing: isLinkingSession } = useLinkEncounterToSessionMutation();

  const link = useCallback(
    (encounterId: string, targetId: string, isLinked: boolean): Promise<unknown> =>
      kind === EncounterLinkKind.Scene
        ? setScene({ input: { id: encounterId, sceneId: targetId, isAssigned: isLinked }, locale })
        : linkToSession({ input: { id: encounterId, sessionId: isLinked ? targetId : null }, locale }),
    [kind, setScene, linkToSession, locale],
  );

  return { link, isProcessing: isSettingScene || isLinkingSession };
}
