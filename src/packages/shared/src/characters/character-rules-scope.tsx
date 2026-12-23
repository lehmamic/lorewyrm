import type { ReactNode } from 'react';

import type { PluginPack } from '@lorewyrm/plugin-api';

import { OwnBooksContext } from '../compendium/own-books-context';
import { RuleEntriesProvider } from '../rule-engine/rule-entries/rule-entries-provider';
import { PublishDetailsScope } from '../side-tools/details/details-scope';

type CharacterRulesScopeProps = {
  systemId: string;
  campaign: { readonly campaignId: string; readonly viewerCanOpen: boolean } | null | undefined;
  viewerIsOwner: boolean;
  pack: PluginPack;
  children: ReactNode;
};

export function CharacterRulesScope({ systemId, campaign, viewerIsOwner, pack, children }: CharacterRulesScopeProps) {
  const campaignId = campaign?.viewerCanOpen ? campaign.campaignId : null;

  return (
    <RuleEntriesProvider systemId={systemId} campaignId={campaignId} onlyAssigned={!viewerIsOwner} pack={pack}>
      <OwnBooksContext value={true}>
        <PublishDetailsScope campaignId={campaignId}>{children}</PublishDetailsScope>
      </OwnBooksContext>
    </RuleEntriesProvider>
  );
}
