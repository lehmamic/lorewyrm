import { useLingui } from '@lingui/react/macro';
import { useCallback } from 'react';

export const CampaignKind = {
  Campaign: 'CAMPAIGN' as CampaignKind,
  OneShot: 'ONE_SHOT' as CampaignKind,
};
export type CampaignKind = 'CAMPAIGN' | 'ONE_SHOT';

export const CampaignRole = {
  GameMaster: 'GAME_MASTER' as CampaignRole,
  Player: 'PLAYER' as CampaignRole,
};
export type CampaignRole = 'GAME_MASTER' | 'PLAYER';

export function useCampaignLabels() {
  const { t } = useLingui();

  const kindLabel = useCallback((kind: string) => (kind === CampaignKind.OneShot ? t`One-shot` : t`Campaign`), [t]);
  const roleLabel = useCallback(
    (role: string | null | undefined) =>
      role === CampaignRole.GameMaster ? t`GM` : role === CampaignRole.Player ? t`Player` : null,
    [t],
  );

  return { kindLabel, roleLabel };
}
