import { useLingui } from '@lingui/react/macro';
import { useCallback, useRef } from 'react';
import { useNavigate } from 'react-router';

import { useLocale } from '../i18n/locale-provider';
import { campaignEncountersPath } from '../routing/app-path';
import { nextTitleNumber } from '../titles/next-title-number';
import { EncounterLinkKind } from './encounter-link';
import { useCreateEncounterMutation } from './use-create-encounter-mutation';

export type EncounterTarget = { kind: EncounterLinkKind; id: string };

export function useCreateEncounter(campaignId: string) {
  const { t } = useLingui();
  const { locale } = useLocale();
  const navigate = useNavigate();
  const { execute, isProcessing } = useCreateEncounterMutation();
  const isCreating = useRef(false);

  const create = useCallback(
    async (titles: readonly string[], target: EncounterTarget | null = null) => {
      if (isCreating.current) {
        return;
      }
      isCreating.current = true;

      try {
        const titleOf = (number: number) => t`Encounter ${number}`;
        const response = await execute({
          input: {
            campaignId,
            title: titleOf(nextTitleNumber(titles, titleOf)),
            sceneId: target?.kind === EncounterLinkKind.Scene ? target.id : null,
            sessionId: target?.kind === EncounterLinkKind.Session ? target.id : null,
          },
          locale,
        });
        await navigate(campaignEncountersPath(campaignId, response.createEncounter.encounter!.id));
      } finally {
        isCreating.current = false;
      }
    },
    [campaignId, execute, locale, navigate, t],
  );

  return { create, isProcessing };
}
