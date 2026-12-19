import type { ReactNode } from 'react';

import type { PluginPack } from '@dm-tool/system-api';

import { OwnBooksContext } from '../compendium/own-books-context';
import { EntryPeekProvider } from '../links/entry-peek-provider';
import { RuleEntriesProvider } from '../rule-engine/rule-entries/rule-entries-provider';

type CharacterRulesScopeProps = {
  systemId: string;
  campaign: { readonly campaignId: string; readonly viewerCanOpen: boolean } | null | undefined;
  pack: PluginPack;
  children: ReactNode;
};

export function CharacterRulesScope({ systemId, campaign, pack, children }: CharacterRulesScopeProps) {
  const campaignId = campaign?.viewerCanOpen ? campaign.campaignId : null;

  return (
    <RuleEntriesProvider systemId={systemId} campaignId={campaignId} pack={pack}>
      <OwnBooksContext value={true}>
        <EntryPeekProvider campaignId={campaignId}>{children}</EntryPeekProvider>
      </OwnBooksContext>
    </RuleEntriesProvider>
  );
}
