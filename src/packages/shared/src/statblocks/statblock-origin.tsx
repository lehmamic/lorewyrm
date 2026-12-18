import { useLingui } from '@lingui/react/macro';
import { Link } from 'react-router';

import { CompendiumEntryLink } from '../compendium/compendium-entry-link';
import { campaignStatblocksPath } from '../routing/app-path';
import { OriginLine } from './statblock-origin.styled';

export type StatblockOriginProps = {
  campaignId: string;
  baseName: string | null;
  baseEntryId: string | null;
  baseStatblockId: string | null;
  copiedFromEntryId: string | null;
};

export function StatblockOrigin({
  campaignId,
  baseName,
  baseEntryId,
  baseStatblockId,
  copiedFromEntryId,
}: StatblockOriginProps) {
  const { t } = useLingui();

  if (baseName && baseStatblockId) {
    return (
      <OriginLine>
        <Link to={campaignStatblocksPath(campaignId, baseStatblockId)}>{t`Based on ${baseName}`}</Link>
      </OriginLine>
    );
  }
  if (baseName && baseEntryId) {
    return (
      <OriginLine>
        <CompendiumEntryLink entryId={baseEntryId}>{t`Based on ${baseName}`}</CompendiumEntryLink>
      </OriginLine>
    );
  }
  if (copiedFromEntryId) {
    return (
      <OriginLine>
        <CompendiumEntryLink entryId={copiedFromEntryId}>{t`Copied from the compendium`}</CompendiumEntryLink>
      </OriginLine>
    );
  }
  return null;
}
